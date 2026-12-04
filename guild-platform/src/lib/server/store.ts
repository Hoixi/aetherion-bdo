import * as warActions from "../war-actions";
import { notificationTarget } from "../discord-target";
import { canViewParties } from "../permissions";
import { hasPermission } from "../permissions";
import * as roleActions from "../role-actions";
import * as reports from "../reports";
import { createHash, randomBytes } from "node:crypto";
import * as model from "../model";
import * as ops from "../operations";
import { z } from "zod";
import { db, sqlTransaction, isPostgres } from "./database";
export { db, closeDatabase } from "./database";
export { emptyWorkspace } from "./empty-workspace";
type Row = {
    data: string;
};
export async function transaction<T>(fn: (state: model.Workspace) => T | Promise<T>): Promise<T> {
    return sqlTransaction(async () => {
        const row = await db().prepare("SELECT data FROM workspace WHERE id=1" + (isPostgres() ? " FOR UPDATE" : "")).get() as Row;
        return fn(JSON.parse(row.data) as model.Workspace);
    });
}
export async function write(s: model.Workspace) {
    await db().prepare("UPDATE workspace SET data=? WHERE id=1").run(JSON.stringify(s));
}
export async function botMutation(key: string, actor: string, guild: string, scope: model.Scope, fn: (s: model.Workspace) => model.Workspace) {
    return await transaction(async (raw) => {
        await db().exec("CREATE TABLE IF NOT EXISTS bot_mutations (id TEXT PRIMARY KEY, result TEXT NOT NULL)");
        const existing = await db().prepare("SELECT result FROM bot_mutations WHERE id=?").get(key) as {
            result: string;
        } | undefined;
        if (existing)
            return JSON.parse(existing.result) as model.Workspace;
        const next = fn(context(raw, actor, guild, scope));
        await write(next);
        const result = publicState(next);
        await db().prepare("INSERT INTO bot_mutations(id,result) VALUES(?,?)").run(key, JSON.stringify(result));
        return result;
    });
}
export function context(s: model.Workspace, actorId: string, guildId?: string, scope?: model.Scope) {
    s.actorId = actorId;
    const owned = s.memberships.filter((m) => m.userId === actorId);
    if (guildId && !owned.some((m) => m.guildId === guildId))
        throw new model.DomainError("FORBIDDEN", "Bu guild’e erişimin yok.");
    s.activeGuildId = guildId || owned[0]?.guildId || "";
    s.scope = scope ?? (model.allianceOf(s) ? "alliance" : "mine");
    if (s.scope !== "mine" && !model.allianceOf(s))
        s.scope = "mine";
    return s;
}
export function publicState(s: model.Workspace) {
    const own = s.memberships
        .filter((m) => m.userId === s.actorId)
        .map((m) => m.guildId);
    const ids = new Set([...own, ...model.accessibleGuildIds(s)]);
    const wars = model.visibleWars(s);
    const partyAccess = canViewParties(s);
    return {
        ...s,
        botGroups: (s.botGroups ?? []).filter((g) => g.expires > Date.now() && (g.guildId === s.activeGuildId || (g.allianceId && s.alliances.some((a) => a.id === g.allianceId && a.guildIds.includes(s.activeGuildId))))),
        roles: (s.roles ?? []).filter((r) => model.accessibleGuildIds(s).includes(r.guildId)),
        reports: (s.reports ?? []).filter((r) => wars.some((w) => w.id === r.warId)),
        guilds: s.guilds.filter((g) => ids.has(g.id)),
        memberships: s.memberships.filter((m) => m.userId === s.actorId),
        alliances: s.alliances.filter((a) => a.guildIds.includes(s.activeGuildId)),
        players: s.players
            .filter((p) => model.accessibleGuildIds(s).includes(p.guildId))
            .map((p) => {
            const prefix = "discord:", suffix = ":" + p.guildId;
            const userId = p.id.startsWith(prefix) && p.id.endsWith(suffix)
                ? p.id.slice(prefix.length, -suffix.length)
                : null;
            const member = s.memberships.find((m) => m.guildId === p.guildId && m.userId === userId);
            return {
                ...p,
                siteRole: member?.role ?? "member",
                siteRoleId: member?.roleId,
            };
        }),
        wars: partyAccess ? wars : wars.map((war) => ({ ...war, parties: [] })),
        audit: partyAccess ? s.audit.filter((a) => a.guildId === s.activeGuildId) : [],
        mapPoints: s.mapPoints.filter((p) => model.accessibleGuildIds(s).includes(p.guildId)),
        modules: {
            entries: ops
                .modules(s)
                .entries.filter((e) => e.guildId === s.activeGuildId),
            integrations: ops.modules(s).integrations[s.activeGuildId]
                ? { [s.activeGuildId]: ops.modules(s).integrations[s.activeGuildId] }
                : {},
        },
    };
}
export async function readWorkspace(actor: string, guild?: string, scope?: model.Scope) {
    return await transaction((s) => publicState(context(s, actor, guild, scope)));
}
export async function missingGearAccounts(actorId: string, guildId: string) {
    return await transaction((raw) => {
        const s = context(raw, actorId, guildId, "mine");
        if (!hasPermission(s, "members.manage"))
            throw new model.DomainError("FORBIDDEN", "Üye yönetimi yetkisi gerekli.");
        const players = s.players.filter((p) => p.guildId === guildId);
        const rows = players.filter((p) => !p.ap || !p.dp).map((p) => ({ name: p.name, discordId: /^discord:(\d+):/.exec(p.id)?.[1] }));
        for (const member of s.memberships.filter((m) => m.guildId === guildId)) {
            if (!players.some((p) => p.id === `discord:${member.userId}:${guildId}`))
                rows.push({ name: `${member.userId} · karakter kaydı yok`, discordId: /^\d{17,20}$/.test(member.userId) ? member.userId : undefined });
        }
        return rows;
    });
}
export async function synchronizeVerifiedRole(actor: string, guild: string, ids: string[]) {
    return await transaction(async (s) => {
        context(s, actor, guild);
        const next = roleActions.applyVerifiedDiscordRoles(s, actor, ids);
        if (next !== s)
            await write(next);
    });
}
const string = z.string().max(100), warInput = z.object({
    title: string.min(3),
    date: string,
    capacity: z.number().int().min(1).max(100),
    tier: string,
    shared: z.boolean(),
});
const party = z.object({
    name: string.min(1).max(80),
    icon: string,
    color: string,
    role: string,
    description: z.string().max(1000),
    capacity: z.number().int().min(1).max(20),
});
const schemas: Record<string, z.ZodType> = {
    renameAlliance: z.tuple([string]),
    switchGuild: z.tuple([string]),
    setScope: z.tuple([z.enum(["mine", "ally", "alliance"])]),
    createGuild: z.tuple([
        z.object({ name: string, tag: string, region: string, code: string }),
    ]),
    createAlliance: z.tuple([string, string]),
    leaveAlliance: z.tuple([]),
    saveParty: z.tuple([string, party, string.optional()]),
    removeParty: z.tuple([string, string]),
    assignPlayer: z.tuple([string, string, string.nullable()]),
    setLeader: z.tuple([string, string, string.nullable()]),
    selectCharacter: z.tuple([
        string,
        string,
        z.object({ classId: string, spec: string }),
    ]),
    createWar: z.tuple([warInput]),
    importMembers: z.tuple([z.string().max(20000)]),
    registerPlayer: z.tuple([string, string]),
    addMapPoint: z.tuple([
        z.object({ label: string, nx: z.number(), ny: z.number(), space: z.enum(["world", "edania"]).optional() }),
    ]),
    removeMapPoint: z.tuple([z.number().int()]),
    saveEntry: z.tuple([
        z.object({
            kind: ops.entrySchema.shape.kind,
            title: string,
            body: z.string().max(4000),
            url: z.string().max(500).optional(),
        }),
    ]),
    deleteEntry: z.tuple([string]),
    reviewApplication: z.tuple([string, z.enum(["accepted", "rejected"])]),
    saveIntegration: z.tuple([ops.integrationSchema]),
    saveAllianceIntegration: z.tuple([ops.integrationSchema]),
    updateGuild: z.tuple([
        z.object({
            name: string,
            tag: string,
            description: z.string().max(500),
            color: string,
        }),
    ]),
};
schemas.importReports = z.tuple([string, z.string().max(20000)]);
schemas.updateProfile = z.tuple([
    z.object({
        name: string,
        classId: string,
        spec: string,
        ap: z.number(),
        dp: z.number(),
        alternatives: z.array(z.object({ classId: string, spec: string })).max(5),
    }),
]);
schemas.updateWar = z.tuple([string, warActions.warEditSchema]);
schemas.deleteWar = z.tuple([string]);
schemas.autoAssign = z.tuple([string]);
schemas.respondToWar = z.tuple([string, warActions.responseSchema]);
schemas.registerByDiscord = z.tuple([string, z.string().regex(/^\d{17,20}$/)]);
schemas.saveGuildRole = z.tuple([
    roleActions.guildRoleSchema,
    string.optional(),
]);
schemas.deleteGuildRole = z.tuple([string]);
schemas.assignGuildRole = z.tuple([string, roleActions.roleAssignmentSchema]);
const hash = (code: string) => createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
async function consume(code: string, kind: string) {
    const row = await db()
        .prepare("SELECT * FROM access_codes WHERE hash=?")
        .get(hash(code)) as {
        kind: string;
        guild_id: string | null;
        uses: number;
        expires: number;
    } | undefined;
    if (!row || row.kind !== kind || row.uses < 1 || row.expires < Date.now())
        throw new model.DomainError("INVALID_CODE", "Kod geçersiz, süresi dolmuş veya kullanılmış.");
    await db()
        .prepare("UPDATE access_codes SET uses=uses-1 WHERE hash=?")
        .run(hash(code));
    return row;
}
export async function issueCode(kind: "platform" | "member" | "alliance", guildId: string | null, uses = 1) {
    const code = randomBytes(12).toString("hex").toUpperCase();
    await db()
        .prepare("INSERT INTO access_codes(hash,kind,guild_id,uses,expires) VALUES(?,?,?,?,?)")
        .run(hash(code), kind, guildId, uses, Date.now() + 7 * 86400000);
    return code;
}
export async function applyCommand(actor: string, guild: string | undefined, scope: model.Scope, name: string, args: unknown[]) {
    if (!Object.prototype.hasOwnProperty.call(schemas, name))
        throw new model.DomainError("INVALID_COMMAND", "Geçersiz işlem.");
    const parsed = schemas[name].parse(args) as unknown[];
    return await transaction(async (raw) => {
        const s = context(raw, actor, guild, scope);
        let next: model.Workspace;
        if (name === "createGuild") {
            const input = parsed[0] as {
                name: string;
                tag: string;
                region: string;
                code: string;
            };
            await consume(input.code, "platform");
            s.platformCodeUses = 0;
            next = model.createGuild(s, { ...input, code: "NODEBASE-DEMO" });
        }
        else if (name === "createAlliance") {
            if (model.membership(s)?.role !== "owner" ||
                s.scope === "ally" ||
                model.allianceOf(s))
                throw new model.DomainError("FORBIDDEN", "Guild sahibi olmalı ve mevcut ittifaktan ayrılmalısın.");
            const invite = await consume(String(parsed[1]), "alliance"), target = invite.guild_id;
            if (!target ||
                target === s.activeGuildId ||
                s.alliances.some((a) => a.guildIds.includes(target)))
                throw new model.DomainError("ALLY_UNAVAILABLE", "Hedef guild ittifak için uygun değil.");
            const title = String(parsed[0]).trim();
            if (title.length < 3 || title.length > 40)
                throw new model.DomainError("INVALID_NAME", "İttifak adı 3–40 karakter olmalı.");
            next = model.nextState(s, "İttifak kuruldu", (d) => {
                d.alliances.push({
                    id: crypto.randomUUID(),
                    name: title,
                    guildIds: [d.activeGuildId, target],
                    ownerGuildId: d.activeGuildId,
                });
                d.scope = "alliance";
            });
        }
        else {
            const handlers = {
                ...model,
                ...ops,
                ...reports,
                ...warActions,
                ...roleActions,
            } as Record<string, unknown>;
            const fn = handlers[name] as (state: model.Workspace, ...a: unknown[]) => model.Workspace;
            next = fn(s, ...parsed);
        }
        await write(next);
        if (process.env.NODEBASE_MODE === "live" && process.env.DISCORD_BOT_TOKEN && ["createWar", "updateWar", "deleteWar", "respondToWar", "registerPlayer"].includes(name)) {
            const war = name === "createWar" ? next.wars[0] : (name === "deleteWar" ? s : next).wars.find((w) => w.id === parsed[0]);
            if (war && (name === "deleteWar" || notificationTarget(next, war)?.announcements)) {
                await db().exec("CREATE TABLE IF NOT EXISTS discord_jobs(id TEXT PRIMARY KEY,payload TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,lease BIGINT NOT NULL DEFAULT 0,created BIGINT NOT NULL,error TEXT)");
                const id = `notify:${name}:${war.id}:${next.revision}`;
                const job = { id, type: -1, token: "", application_id: "internal", member: { user: { id: actor } }, internal: { guildId: next.activeGuildId, warId: war.id, syncEvent: name === "updateWar", action: name === "createWar" ? "create" : name === "deleteWar" ? "delete" : "update" } };
                await db().prepare("INSERT INTO discord_jobs(id,payload,created) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING").run(id, JSON.stringify(job), Date.now());
            }
        }
        return publicState(next);
    });
}
export async function joinGuild(actor: string, code: string) {
    return await transaction(async (raw) => {
        const row = await consume(code, "member");
        if (!row.guild_id || !raw.guilds.some((g) => g.id === row.guild_id))
            throw new model.DomainError("INVALID_CODE", "Guild bulunamadı.");
        if (raw.memberships.some((m) => m.userId === actor && m.guildId === row.guild_id))
            throw new model.DomainError("ALREADY_MEMBER", "Bu guild’e zaten üyesin.");
        raw.memberships.push({
            userId: actor,
            guildId: row.guild_id,
            role: "member",
        });
        raw.revision++;
        context(raw, actor, row.guild_id);
        await write(raw);
        return publicState(raw);
    });
}
export async function limit(key: string, max = 30) {
    const now = Date.now();
    const row = await db().prepare(`INSERT INTO rate_limits(key,count,reset) VALUES(?,1,?)
    ON CONFLICT(key) DO UPDATE SET count=CASE WHEN rate_limits.reset<? THEN 1 ELSE rate_limits.count+1 END,
    reset=CASE WHEN rate_limits.reset<? THEN ? ELSE rate_limits.reset END RETURNING count,reset`)
        .get(key, now + 60000, now, now, now + 60000) as {
        count: number;
        reset: number;
    };
    if (row.count > max)
        throw new model.DomainError("RATE_LIMIT", "Çok fazla istek. Bir dakika sonra tekrar dene.");
}
