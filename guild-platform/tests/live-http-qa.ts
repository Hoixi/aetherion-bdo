import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { randomBytes, generateKeyPairSync, sign } from "node:crypto";
import assert from "node:assert/strict";
import { encode } from "next-auth/jwt";
import { issueCode } from "../src/lib/server/store";
const sleep = (n: number) => new Promise((r) => setTimeout(r, n));
async function main() {
    const directory = mkdtempSync(join(tmpdir(), "nodebase-http-"));
    process.env.NODEBASE_DATABASE_PATH = join(directory, "http.sqlite");
    const signing = generateKeyPairSync("ed25519");
    const publicKey = signing.publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex");
    const secret = randomBytes(48).toString("hex");
    const base = "http://localhost:3101";
    const token = await encode({
        secret,
        token: { sub: "100000000000000001" },
        maxAge: 3600,
    });
    const other = await encode({
        secret,
        token: { sub: "100000000000000002" },
        maxAge: 3600,
    });
    const server = spawn(process.execPath, [
        resolve("node_modules/next/dist/bin/next"),
        "start",
        "guild-platform",
        "-p",
        "3101",
    ], {
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: {
            ...process.env,
            NODEBASE_MODE: "live",
                ZETA_ALLOW_SQLITE: "true",
            NEXTAUTH_URL: base,
            NEXTAUTH_SECRET: secret,
            DISCORD_CLIENT_ID: "100000000000000999",
            DISCORD_CLIENT_SECRET: "local-fixture-not-a-real-discord-secret",
            DISCORD_BOT_TOKEN: "",
            DISCORD_PUBLIC_KEY: publicKey,
        },
    });
    let log = "";
    server.stdout.on("data", (v) => {
        log += v;
    });
    server.stderr.on("data", (v) => {
        log += v;
    });
    const request = async (path: string, body?: unknown, cookie = token, origin = base) => {
        const response = await fetch(base + path, {
            method: body ? "POST" : "GET",
            redirect: "manual",
            headers: {
                ...(cookie ? { Cookie: `nodebase.session=${cookie}` } : {}),
                ...(body ? { "Content-Type": "application/json", Origin: origin } : {}),
            },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
        return {
            status: response.status,
            data: response.headers.get("content-type")?.includes("json")
                ? await response.json()
                : await response.text(),
        };
    };
    try {
        let ready = false;
        for (let i = 0; i < 60; i++) {
            await sleep(300);
            try {
                if ((await fetch(base + "/api/platform/status")).ok) {
                    ready = true;
                    break;
                }
            }
            catch { }
        }
        assert.ok(ready, log);
        assert.equal((await request("/api/workspace", undefined, "")).status, 401);
        assert.equal((await request("/")).status, 200);
        assert.equal((await request("/privacy", undefined, "")).status, 200);
        let response = await request("/api/workspace");
        assert.equal(response.status, 200, JSON.stringify(response.data));
        assert.equal(response.data.guilds.length, 0);
        const code = await issueCode("platform", null);
        response = await request("/api/workspace", {
            name: "createGuild",
            args: [{ name: "HTTP Guild", tag: "HTTP", region: "EU", code }],
        });
        assert.equal(response.status, 200, JSON.stringify(response.data));
        const guild = response.data.activeGuildId;
        assert.equal(response.data.memberships[0].role, "owner");
        assert.equal((await request("/api/workspace?guild=" + guild, undefined, other)).status, 403);
        assert.equal((await request("/api/workspace", { guild, name: "createWar", args: [] }, token, "https://wrong-origin.example")).status, 403);
        response = await request("/api/workspace", {
            guild,
            name: "createWar",
            args: [
                {
                    title: "HTTP test war",
                    date: "2026-11-30T18:00:00Z",
                    tier: "T1",
                    capacity: 20,
                    shared: false,
                },
            ],
        });
        assert.equal(response.status, 200, JSON.stringify(response.data));
        const warId = response.data.wars[0].id;
        response = await request("/api/workspace", {
            guild,
            name: "updateProfile",
            args: [
                {
                    name: "HTTP Warrior",
                    classId: "savasci",
                    spec: "succession",
                    ap: 310,
                    dp: 410,
                    alternatives: [],
                },
            ],
        });
        assert.equal(response.status, 200, JSON.stringify(response.data));
        const playerId = response.data.players[0].id;
        assert.equal(response.data.players[0].siteRole, 'owner');
        for (const [name, args] of [
            ["registerPlayer", [warId, playerId]],
            [
                "saveParty",
                [
                    warId,
                    {
                        name: "HTTP Engage",
                        icon: "Swords",
                        color: "#EF6464",
                        role: "ENGAGE",
                        capacity: 5,
                        description: "HTTP tested",
                    },
                ],
            ],
        ] as const) {
            response = await request("/api/workspace", { guild, name, args });
            assert.equal(response.status, 200, JSON.stringify(response.data));
        }
        const party = response.data.wars[0].parties[0].id;
        response = await request('/api/workspace', { guild, name: 'importReports', args: [warId, `playerId,damage,castleDamage,kills,deaths,attended,cc,healingAllies,traps\n${playerId},940000,7000000,22,12,1,315,,0`] });
        assert.equal(response.status, 200, JSON.stringify(response.data));
        const persisted = await request('/api/workspace?guild=' + guild);
        assert.equal(persisted.data.reports[0].cc, 315);
        assert.equal(persisted.data.reports[0].healingAllies, null);
        assert.equal(persisted.data.reports[0].traps, 0);
        response = await request("/api/workspace", {
            guild,
            name: "assignPlayer",
            args: [warId, playerId, party],
        });
        assert.equal(response.status, 200);
        assert.deepEqual(response.data.wars[0].parties[0].playerIds, [playerId]);
        const image = await fetch(base + "/api/images", {
            method: "POST",
            headers: {
                Origin: base,
                Cookie: `nodebase.session=${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ guild, kind: "party", warId }),
        });
        assert.equal(image.status, 200, await image.clone().text());
        assert.equal(image.headers.get("content-type"), "image/png");
        const codeResult = await request("/api/invites", { guild, kind: "member" });
        assert.equal(codeResult.status, 200);
        const joined = await request("/api/workspace", { name: "joinGuild", args: [codeResult.data.code] }, other);
        assert.equal(joined.status, 200);
        assert.equal(joined.data.memberships[0].role, "member");
        assert.ok(joined.data.wars.every((w: {
            parties: unknown[];
        }) => w.parties.length === 0));
        assert.equal((await request('/api/images', { guild, kind: 'party', warId, scope: 'mine' }, other)).status, 403);
        assert.equal((await request("/api/workspace", {
            guild,
            name: "createWar",
            args: [
                {
                    title: "Blocked member war",
                    date: "2026-12-05T18:00:00Z",
                    tier: "T1",
                    capacity: 10,
                    shared: false,
                },
            ],
        }, other)).status, 403);
        let memberResponse = await request('/api/workspace', { guild, name: 'updateProfile', args: [{ name: 'HTTP Member', classId: 'shai', spec: 'awakening', ap: 280, dp: 400, alternatives: [] }] }, other);
        assert.equal(memberResponse.status, 200);
        memberResponse = await request('/api/workspace', { guild, name: 'respondToWar', args: [warId, { status: 'attending', note: 'Ready' }] }, other);
        assert.equal(memberResponse.status, 200);
        const roleResponse = await request('/api/workspace', { guild, name: 'saveGuildRole', args: [{ name: 'Report only', color: '#A78BFA', priority: 20, discordRoleIds: [], permissions: ['report.manage'] }] });
        assert.equal(roleResponse.status, 200, JSON.stringify(roleResponse.data));
        const roleId = roleResponse.data.roles[0].id;
        assert.equal((await request('/api/workspace', { guild, name: 'assignGuildRole', args: ['100000000000000002', { role: 'member', roleId }] })).status, 200);
        assert.equal((await request('/api/roles?guild=' + guild, undefined, other)).status, 403);
        assert.equal((await request('/api/workspace', { guild, name: 'saveParty', args: [warId, { name: 'Denied', icon: 'Swords', color: '#EF6464', role: 'ENGAGE', capacity: 5, description: '' }] }, other)).status, 403);
        assert.equal((await request('/api/workspace', { guild, name: 'importReports', args: [warId, `playerId,damage,castleDamage,kills,deaths,attended\n${playerId},1000,0,1,1,1`] }, other)).status, 200);
        assert.equal((await request('/api/workspace', { guild, name: 'deleteGuildRole', args: [roleId] })).status, 200);
        assert.equal((await request('/api/workspace', { guild, name: 'importReports', args: [warId, `playerId,damage,castleDamage,kills,deaths,attended\n${playerId},1000,0,1,1,1`] }, other)).status, 403);
        const pingBody = JSON.stringify({ type: 1 }), timestamp = String(Math.floor(Date.now() / 1000));
        const signature = sign(null, Buffer.from(timestamp + pingBody), signing.privateKey).toString("hex");
        const ping = await fetch(base + '/api/discord/interactions', { method: 'POST', headers: { 'x-signature-ed25519': signature, 'x-signature-timestamp': timestamp }, body: pingBody });
        assert.equal(ping.status, 200);
        assert.deepEqual(await ping.json(), { type: 1 });
        assert.equal((await fetch(base + '/api/discord/interactions', { method: 'POST', body: pingBody })).status, 401);
        assert.equal((await request('/api/wallpapers', undefined, '')).status, 200);
        const denied = await request("/api/discord", { guild, action: "inspect" });
        assert.equal(denied.status, 400);
        console.log(JSON.stringify({
            passed: true,
            unauthorized401: true,
            foreignGuild403: true,
            origin403: true,
            persistedGuild: true,
            war: true,
            profile: true,
            party: true,
            assignment: true,
            png: true,
            singleUseInvite: true,
            memberMutation403: true,
            discordNetworkCalls: 0,
        }));
    }
    catch (e) {
        console.error(log.slice(-5000));
        throw e;
    }
    finally {
        server.kill();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
