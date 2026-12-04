import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { seedWorkspace } from "../src/lib/seed";
import { transaction, write, db, applyCommand } from "../src/lib/server/store";
import { handleBotInteraction, type Interaction } from "../src/lib/server/bot-handler";
import { enqueueInteraction, drainDiscordJob } from "../src/lib/server/discord-worker";
import { discordWorkspace } from "../src/lib/server/bot-context";
const dir = mkdtempSync(join(tmpdir(), "zeta-bot-test-"));
process.env.NODEBASE_DATABASE_PATH = join(dir, "bot.sqlite");
test("bot profile, command permissions, durable queue and single-channel announcements use mocked Discord only", async () => {
    const originalFetch = globalThis.fetch;
    const oldToken = process.env.DISCORD_BOT_TOKEN, oldMode = process.env.NODEBASE_MODE;
    process.env.DISCORD_BOT_TOKEN = "test-token";
    process.env.NODEBASE_MODE = "live";
    process.env.ZETA_ALLOW_SQLITE = "true";
    const config = { serverId: "100000000000000001", channelId: "100000000000000002", memberRoleId: "", officerRoleId: "", announcements: true, roster: true, scheduledEvents: true };
    const seed = seedWorkspace();
    seed.modules = { entries: [], integrations: { nova: config } };
    seed.memberships.push({ userId: "100000000000000009", guildId: "nova", role: "member" });
    await transaction(async () => await write(seed));
    const calls: {
        url: string;
        method: string;
        body: unknown;
    }[] = [];
    globalThis.fetch = async (url, init = {}) => {
        const address = String(url);
        assert.ok(address.startsWith("https://discord.com/api/v10/"), "No unexpected network destinations");
        calls.push({ url: address, method: init.method ?? "GET", body: init.body });
        if (address.includes("/webhooks/"))
            return Response.json({ id: "response" });
        if (address.includes("/channels/") && !address.includes("/messages"))
            return Response.json({ id: config.channelId, guild_id: config.serverId, type: 0 });
        if (address.includes("/scheduled-events"))
            return Response.json({ id: "100000000000000099" });
        if (address.includes("/messages"))
            return Response.json({ id: "100000000000000003" });
        throw new Error("Unexpected Discord call: " + address);
    };
    try {
        const make = (name: string, id: string, actor = "demo-furkan"): Interaction => ({ id, application_id: "100000000000000004", token: "test-interaction-token", type: 2, guild_id: config.serverId, channel_id: config.channelId, member: { user: { id: actor }, roles: [] }, data: { name } });
        const profile = await handleBotInteraction(make("profile", "100000000000000010"));
        assert.ok(profile.png && profile.png.length > 10000);
        const create = make("savaş-aç", "100000000000000011");
        create.data!.options = [{ name: "başlık", value: "Bot Test War" }, { name: "tarih", value: "2026-12-06T21:00:00+03:00" }];
        await handleBotInteraction(create);
        await handleBotInteraction(create);
        assert.equal(calls.filter((c) => c.method === "POST" && c.url.endsWith("/messages")).length, 1);
        assert.equal(await transaction((s) => s.wars.filter((w) => w.title === "Bot Test War").length), 1);
        const denied = { ...create, id: "100000000000000012", member: { user: { id: "100000000000000009" }, roles: [] } };
        await assert.rejects(handleBotInteraction(denied));
        await assert.rejects(async () => await discordWorkspace("demo-furkan", "999999999999999999"));
        const queued = make("profile", "100000000000000013");
        await enqueueInteraction(queued);
        await enqueueInteraction(queued);
        await drainDiscordJob();
        await drainDiscordJob();
        assert.equal((await db().prepare("SELECT status FROM discord_jobs WHERE id=?").get(queued.id) as {
            status: string;
        }).status, "done");
        assert.equal(calls.filter((c) => c.url.includes("/webhooks/")).length, 1);
        assert.ok(calls.find((c) => c.url.includes("/webhooks/"))?.body instanceof FormData);
        const web = await applyCommand("demo-furkan", "nova", "mine", "createWar", [{ title: "Queued web war", date: "2026-12-07T21:00:00+03:00", capacity: 30, tier: "T1", shared: false }]);
        const queuedWar = web.wars.find((w) => w.title === "Queued web war")!;
        await drainDiscordJob();
        assert.equal(calls.filter((c) => c.method === "POST" && c.url.endsWith("/messages")).length, 2);
        assert.equal(calls.filter((c) => c.method === "POST" && c.url.endsWith("/scheduled-events")).length, 2);
        await applyCommand("demo-furkan", "nova", "mine", "deleteWar", [queuedWar.id]);
        await drainDiscordJob();
        assert.ok(calls.some((c) => c.method === "DELETE" && c.url.includes("/messages/")));
    }
    finally {
        globalThis.fetch = originalFetch;
        if (oldToken === undefined)
            delete process.env.DISCORD_BOT_TOKEN;
        else
            process.env.DISCORD_BOT_TOKEN = oldToken;
        if (oldMode === undefined)
            delete process.env.NODEBASE_MODE;
        else
            process.env.NODEBASE_MODE = oldMode;
        // Windows holds the SQLite handle until this isolated test process exits.
        assert.equal(dirname(resolve(dir)), resolve(tmpdir()));
        assert.ok(resolve(dir).startsWith(join(resolve(tmpdir()), "zeta-bot-test-")));
        try {
            rmSync(dir, { recursive: true, force: true });
        }
        catch { /* OS cleanup may follow process exit. */ }
    }
});
