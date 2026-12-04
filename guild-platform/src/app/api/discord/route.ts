import { renderShareImage } from "../../../lib/server/share-image";
import { ranking } from "../../../lib/reports";
import { actor, body, failure, sameOrigin } from "../../../lib/server/http";
import { readWorkspace, applyCommand, limit, db, } from "../../../lib/server/store";
import { discord, verifyServer, uploadImage, } from "../../../lib/server/discord";
import { membership, DomainError, getWar } from "../../../lib/model";
import { modules, integrationSchema } from "../../../lib/operations";
import { allianceOf } from "../../../lib/model";
import { notificationTarget } from "../../../lib/discord-target";
import { publishWar } from "../../../lib/server/bot-handler";
import { hasPermission } from "../../../lib/permissions";
import { enqueueDelivery } from "../../../lib/server/discord-delivery";
import { z } from "zod";
export async function POST(request: Request) {
    try {
        sameOrigin(request);
        const id = await actor();
        await limit("discord:" + id, 5);
        const input = z
            .object({
            guild: z.string(),
            action: z.enum(["inspect", "save", "roster", "ranking", "announce", "announcement"]),
            entryId: z.string().max(100).optional(),
            dm: z.boolean().default(false),
            scope: z.enum(["mine", "alliance"]).default("mine"),
            config: integrationSchema.optional(),
            target: z.enum(["guild", "alliance"]).default("guild"),
            warId: z.string().optional(),
        })
            .parse(await body(request));
        const s = await readWorkspace(id, input.guild);
        s.scope = input.scope;
        if (input.action === "announcement") {
            if (!process.env.DISCORD_BOT_TOKEN)
                throw new DomainError("UNAVAILABLE", "Yeni bot henüz bağlanmadı.");
            if (!hasPermission(s, "announcements.manage") || !modules(s).entries.some((e) => e.id === input.entryId && e.guildId === s.activeGuildId && e.kind === "announcement"))
                throw new DomainError("FORBIDDEN", "Bu duyuruyu paylaşma yetkin yok.");
            if (!notificationTarget(s)?.announcements)
                throw new DomainError("INVALID_CONFIG", "Önce bildirim kanalını aç.");
            await enqueueDelivery(id, s.activeGuildId, "announcement", input.entryId!, input.dm, input.scope);
            return Response.json({ queued: true });
        }
        if (input.action === "announce") {
            const war = getWar(s, input.warId ?? "");
            if (!hasPermission(s, "war.manage") || war.ownerGuildId !== s.activeGuildId)
                throw new DomainError("FORBIDDEN", "Bu savaşı duyurma yetkin yok.");
            return Response.json({ sent: true, messageId: await publishWar(s, war) });
        }
        if (membership(s)?.role !== "owner")
            throw new DomainError("FORBIDDEN", "Guild sahibi yetkisi gerekli.");
        const war = input.action === "roster" ? getWar(s, input.warId ?? "") : null;
        const config = input.action === "save"
            ? input.config
            : input.action === "inspect" ? (input.target === "alliance" ? allianceOf(s)?.discord : modules(s).integrations[s.activeGuildId]) : notificationTarget(s, war);
        if (!config)
            throw new DomainError("INVALID_CONFIG", "Önce Discord sunucusu ve kanalı ayarla.");
        const guild = input.action === "save" || input.action === "inspect" ? await verifyServer(config.serverId, id) : await discord<{
            name: string;
        }>(`/guilds/${config.serverId}`);
        const channel = await discord<{
            id: string;
            guild_id: string;
            name: string;
            type: number;
        }>(`/channels/${config.channelId}`);
        if (channel.guild_id !== config.serverId || ![0, 5].includes(channel.type))
            throw new DomainError("INVALID_CHANNEL", "Kanal bu sunucunun metin kanalı olmalı.");
        if (input.action === "save")
            return Response.json({
                workspace: await applyCommand(id, input.guild, "mine", input.target === "alliance" ? "saveAllianceIntegration" : "saveIntegration", [
                    config,
                ]),
                server: guild.name,
                channel: channel.name,
            });
        if (input.action === "inspect")
            return Response.json({
                server: guild.name,
                channel: channel.name,
                connected: true,
            });
        if (!config.roster)
            throw new DomainError("FORBIDDEN", "Image sharing is disabled.");
        if (war && (war.ownerGuildId !== s.activeGuildId || !war.parties.length))
            throw new DomainError("FORBIDDEN", "Create a party in your own war first.");
        if (!war && !ranking(s).rows.length)
            throw new DomainError("EMPTY_REPORT", "No combat reports available.");
        const png = await renderShareImage(s, war ? "party" : "ranking", war?.id);
        const sent = await uploadImage(config.channelId, png, war ? war.title : "Zeta / Last 5 wars damage ranking");
        if (war && input.dm)
            await enqueueDelivery(id, s.activeGuildId, "party-dm", war.id, false, input.scope);
        await db()
            .prepare("INSERT INTO delivery_log(id,guild_id,war_id,message_id,created) VALUES(?,?,?,?,?)")
            .run(crypto.randomUUID(), s.activeGuildId, war?.id ?? "ranking", sent.id, Date.now());
        return Response.json({ sent: true, messageId: sent.id });
    }
    catch (e) {
        return failure(e);
    }
}
