import { createHash } from "node:crypto";
import { DomainError, getWar, selectedGuildIds, type Workspace } from "../model";
import { hasPermission, canViewParties } from "../permissions";
import { notificationTarget } from "../discord-target";
import { modules } from "../operations";
import { discord } from "./discord";
import { db, transaction } from "./store";
import type { Interaction } from "./bot-handler";
async function sendDm(actor: string, content: string, nonce: string) {
    const channel = await discord<{
        id: string;
    }>("/users/@me/channels", { method: "POST", body: JSON.stringify({ recipient_id: actor }) });
    return discord(`/channels/${channel.id}/messages`, { method: "POST", body: JSON.stringify({ content: content.slice(0, 2000), allowed_mentions: { parse: [] }, nonce: createHash("sha256").update(nonce).digest("hex").slice(0, 24), enforce_nonce: true }) });
}
export async function deliverPartyDms(s: Workspace, warId: string, key: string) {
    if (!canViewParties(s))
        throw new DomainError("FORBIDDEN", "Parti yetkisi gerekli.");
    const w = getWar(s, warId);
    for (const party of w.parties.filter((p) => s.scope === "alliance" || selectedGuildIds(s).includes(p.guildId)))
        for (const playerId of party.playerIds) {
            const user = /^discord:(\d{17,20}):/.exec(playerId)?.[1];
            if (!user)
                continue;
            const names = party.playerIds.map((id) => s.players.find((p) => p.id === id)?.name ?? "Üye").join(", ");
            try {
                await sendDm(user, `Zeta · ${w.title}\nPartin: ${party.name}\nGörev: ${party.description || "—"}\nÜyeler: ${names}\n${process.env.NEXTAUTH_URL}/wars/${w.id}`, key + user);
            }
            catch { /* Users may keep their DMs closed. Channel sharing stays available. */ }
        }
}
export async function deliverAnnouncement(s: Workspace, entryId: string, key: string, dm = false) {
    if (!hasPermission(s, "announcements.manage"))
        throw new DomainError("FORBIDDEN", "Duyuru yetkisi gerekli.");
    const entry = modules(s).entries.find((e) => e.id === entryId && e.guildId === s.activeGuildId && e.kind === "announcement");
    if (!entry)
        throw new DomainError("NOT_FOUND", "Duyuru bulunamadı.");
    const target = notificationTarget(s);
    if (!target?.announcements)
        throw new DomainError("INVALID_CONFIG", "Duyuru kanalı açık değil.");
    const channel = await discord<{
        guild_id: string;
        type: number;
    }>(`/channels/${target.channelId}`);
    if (channel.guild_id !== target.serverId || ![0, 5].includes(channel.type))
        throw new DomainError("FORBIDDEN", "Geçersiz duyuru kanalı.");
    await discord(`/channels/${target.channelId}/messages`, { method: "POST", body: JSON.stringify({ embeds: [{ title: entry.title, description: entry.body.slice(0, 4000), color: 0xdfb56f, footer: { text: "Zeta" } }], allowed_mentions: { parse: [] }, nonce: createHash("sha256").update(key).digest("hex").slice(0, 24), enforce_nonce: true }) });
    if (dm) {
        const users = await transaction((raw) => raw.memberships.filter((m) => m.guildId === s.activeGuildId).map((m) => m.userId));
        for (const user of users)
            if (/^\d{17,20}$/.test(user)) {
                try {
                    await sendDm(user, `Zeta · ${entry.title}\n${entry.body}\n${process.env.NEXTAUTH_URL}/announcements`, key + user);
                }
                catch { /* Do not retry other recipients because one member closed their DMs. */ }
            }
    }
}
export async function enqueueDelivery(actor: string, guildId: string, action: "party-dm" | "announcement", itemId: string, dm = false, scope: Workspace["scope"] = "mine") {
    const id = `delivery:${crypto.randomUUID()}`;
    const payload: Interaction = { id, type: -1, application_id: "internal", token: "", member: { user: { id: actor } }, internal: { guildId, warId: itemId, action, dm, scope } };
    await db().exec("CREATE TABLE IF NOT EXISTS discord_jobs(id TEXT PRIMARY KEY,payload TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,lease BIGINT NOT NULL DEFAULT 0,created BIGINT NOT NULL,error TEXT)");
    await db().prepare("INSERT INTO discord_jobs(id,payload,created) VALUES(?,?,?)").run(id, JSON.stringify(payload), Date.now());
}
