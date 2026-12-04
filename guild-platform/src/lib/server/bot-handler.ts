import { createHash } from "node:crypto";
import { type Workspace, type War, DomainError, selfPlayerId, visibleWars, visiblePlayers, getWar, createWar, membership } from "../model";
import { updateProfile } from "../operations";
import { respondToWar } from "../war-actions";
import { groupAction, type BotGroup } from "../bot-groups";
import { hasPermission, canViewParties } from "../permissions";
import { getClassByID, hasClassVariants } from "../classes";
import { playerProfile } from "../player-views";
import { notificationTarget } from "../discord-target";
import { discordWorkspace } from "./bot-context";
import { botMutation, db, missingGearAccounts } from "./store";
import { discord } from "./discord";
import { renderProfileImage } from "./profile-image";
import { renderShareImage } from "./share-image";
import { COMMANDS } from "../discord-commands";
import { refreshActorRole } from "./role-sync";
import { syncScheduledEvent } from "./discord-scheduled-events";
export type Interaction = {
    internal?: {
        guildId: string;
        warId: string;
        action: "create" | "update" | "delete" | "party-dm" | "announcement";
        dm?: boolean;
        scope?: "mine" | "ally" | "alliance";
        syncEvent?: boolean;
    };
    id: string;
    application_id: string;
    token: string;
    type: number;
    guild_id?: string;
    channel_id?: string;
    member?: {
        user?: {
            id: string;
        };
        roles?: string[];
    };
    user?: {
        id: string;
    };
    message?: {
        id: string;
    };
    data?: {
        name?: string;
        custom_id?: string;
        options?: {
            name: string;
            value?: string | number | boolean;
        }[];
        components?: {
            components?: {
                custom_id: string;
                value?: string;
            }[];
        }[];
    };
};
export type BotReply = {
    content?: string;
    embeds?: object[];
    components?: object[];
    png?: Buffer;
    filename?: string;
};
const baseUrl = () => (process.env.NEXTAUTH_URL || "http://localhost:3100").replace(/\/$/, "");
const embed = (title: string, description: string, fields?: {
    name: string;
    value: string;
    inline?: boolean;
}[]) => ({ title: title.slice(0, 256), description: description.slice(0, 4096), color: 0xdfb56f, fields, footer: { text: "Zeta · Guild Operations" } });
const field = (name: string, value: unknown) => ({ name, value: String(value ?? "—").slice(0, 1024), inline: true });
const link = (label: string, path: string) => ({ type: 1, components: [{ type: 2, style: 5, label, url: baseUrl() + path }] });
export const warButtons = (w: War) => [{ type: 1, components: [
            { type: 2, style: 3, label: "Katılıyorum", custom_id: `zeta:war:${w.id}:attend` },
            { type: 2, style: 4, label: "Katılmıyorum", custom_id: `zeta:war:${w.id}:decline` },
            { type: 2, style: 2, label: "Not ekle", custom_id: `zeta:war:${w.id}:note` },
            { type: 2, style: 5, label: "Savaşı aç", url: `${baseUrl()}/wars/${w.id}` },
        ] }];
const warEmbed = (s: Workspace, w: War) => embed(w.title, `${new Date(w.date).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}\n${w.notes || "Katılımını aşağıdaki düğmelerle bildir."}`, [field("Kademe", w.tier), field("Katılan", w.participantIds.length), field("Kontenjan", w.capacity)]);
const groupButtons = (g: BotGroup) => [{ type: 1, components: ["join", "leave", "cancel"].map((action, i) => ({ type: 2, style: [3, 2, 4][i], label: ["Katıl", "Ayrıl", "İptal"][i], custom_id: `zeta:group:${g.id}:${action}`, disabled: g.expires <= Date.now() })) }];
const groupEmbed = (s: Workspace, g: BotGroup) => embed(g.title, g.expires <= Date.now() ? "Grup kapandı." : `${g.members.length}/${g.capacity} kişi · 2 saat geçerli`, [field("Üyeler", g.members.map((id) => s.players.find((p) => p.id === id)?.name ?? "Üye").join("\n") || "Henüz kimse yok")]);
async function checkedChannel(serverId: string, channelId: string) {
    const channel = await discord<{
        guild_id: string;
        type: number;
    }>(`/channels/${channelId}`);
    if (channel.guild_id !== serverId || ![0, 5].includes(channel.type))
        throw new DomainError("FORBIDDEN", "Bildirim kanalı bu sunucuya ait değil.");
}
export async function publishWar(s: Workspace, w: War, existingOnly = false) {
    const target = notificationTarget(s, w);
    if (!target || !target.announcements) {
        if (existingOnly)
            return;
        throw new DomainError("INVALID_CONFIG", "Savaş kaydedildi. Duyuru için Discord bildirim kanalını aç.");
    }
    await checkedChannel(target.serverId, target.channelId);
    const key = `${target.key}:war:${w.id}`;
    await db().exec("CREATE TABLE IF NOT EXISTS bot_messages (id TEXT PRIMARY KEY, channel TEXT NOT NULL, message TEXT NOT NULL)");
    const old = await db().prepare("SELECT channel,message FROM bot_messages WHERE id=?").get(key) as {
        channel: string;
        message: string;
    } | undefined;
    if (existingOnly && !old)
        return;
    const payload = { embeds: [warEmbed(s, w)], components: warButtons(w), allowed_mentions: { parse: [] }, nonce: createHash("sha256").update(key).digest("hex").slice(0, 24), enforce_nonce: true };
    if (old) {
        await discord(`/channels/${old.channel}/messages/${old.message}`, { method: "PATCH", body: JSON.stringify(payload) });
        if (!existingOnly)
            await syncScheduledEvent(s, w);
        return old.message;
    }
    const sent = await discord<{
        id: string;
    }>(`/channels/${target.channelId}/messages`, { method: "POST", body: JSON.stringify(payload) });
    await db().prepare("INSERT INTO bot_messages(id,channel,message) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET channel=excluded.channel,message=excluded.message").run(key, target.channelId, sent.id);
    await syncScheduledEvent(s, w);
    return sent.id;
}
export async function handleBotInteraction(i: Interaction): Promise<BotReply> {
    const actor = i.member?.user?.id ?? i.user?.id;
    if (!actor || !i.guild_id)
        throw new DomainError("FORBIDDEN", "Komutu bağlı bir Discord sunucusunda kullan.");
    const options = i.data?.options ?? [];
    const value = (name: string) => options.find((o) => o.name === name)?.value;
    const text = (name: string, fallback = "") => String(value(name) ?? fallback);
    if (i.data?.name === "login") {
        const channel = await discord<{
            id: string;
        }>("/users/@me/channels", { method: "POST", body: JSON.stringify({ recipient_id: actor }) });
        await discord(`/channels/${channel.id}/messages`, { method: "POST", body: JSON.stringify({ content: `Zeta giriş: ${baseUrl()}/login\nDiscord ile giriş yap. Guild üyeliği ayrıca doğrulanır.`, allowed_mentions: { parse: [] }, nonce: i.id, enforce_nonce: true }) });
        return { content: "Giriş bağlantısı özel mesajına gönderildi.", components: [link("Zeta giriş", "/login")] };
    }
    let s: Workspace = await discordWorkspace(actor, i.guild_id, text("guild") || undefined, i.member?.roles);
    await refreshActorRole(actor, s.activeGuildId);
    s = await discordWorkspace(actor, i.guild_id, text("guild") || undefined);
    const mutate = async (suffix: string, fn: (state: Workspace) => Workspace) => {
        const result = await botMutation(`${i.id}:${suffix}`, actor, s.activeGuildId, s.scope, fn);
        s = await discordWorkspace(actor, i.guild_id!, text("guild") || undefined);
        return result;
    };
    const self = () => s.players.find((p) => p.id === selfPlayerId(s));
    const requirePermission = (permission: Parameters<typeof hasPermission>[1]) => { if (!hasPermission(s, permission))
        throw new DomainError("FORBIDDEN", "Bu işlem için guild yetkin yok."); };
    const latestWar = () => {
        const wars = visibleWars(s).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
        const q = text("savaş").toLocaleLowerCase("tr");
        const w = q ? wars.find((w) => w.title.toLocaleLowerCase("tr").includes(q)) : wars.find((w) => Date.parse(w.date) >= Date.now()) ?? wars[0];
        if (!w)
            throw new DomainError("NOT_FOUND", "Bu görünümde savaş yok.");
        return w;
    };
    if (i.type === 3 || i.type === 5) {
        const [, kind, id, action] = (i.data?.custom_id ?? "").split(":");
        if (kind === "war") {
            const war = getWar(s, id);
            const note = i.type === 5 ? i.data?.components?.flatMap((row) => row.components ?? []).find((c) => c.custom_id === "note")?.value ?? "" : war.responses?.[selfPlayerId(s)]?.note ?? "";
            await mutate("rsvp", (state) => respondToWar(state, id, { status: action === "decline" ? "declined" : i.type === 5 ? (war.responses?.[selfPlayerId(s)]?.status ?? "attending") : "attending", note }));
            const updated = getWar(s, id);
            // Update the single published announcement; never fan out to both guilds.
            await publishWar(s, updated, true);
            return { content: "Katılımın kaydedildi.", components: [link("Savaş detayları", `/wars/${id}`)] };
        }
        if (kind === "group" && ["join", "leave", "cancel"].includes(action)) {
            const existing = s.botGroups?.find((g) => g.id === id);
            if (!existing || existing.serverId !== i.guild_id)
                throw new DomainError("FORBIDDEN", "Grup bu sunucuya ait değil.");
            await mutate("group", (state) => groupAction(state, action as "join" | "leave" | "cancel", { id }));
            const group = s.botGroups?.find((g) => g.id === id) ?? { ...existing, expires: 0 };
            if (i.message?.id)
                await discord(`/channels/${existing.channelId}/messages/${i.message.id}`, { method: "PATCH", body: JSON.stringify({ embeds: [groupEmbed(s, group)], components: groupButtons(group), allowed_mentions: { parse: [] } }) });
            return { content: action === "join" ? "Gruba katıldın." : action === "leave" ? "Gruptan ayrıldın." : "Grup iptal edildi." };
        }
        throw new DomainError("INVALID_COMMAND", "Bilinmeyen düğme.");
    }
    const name = i.data?.name;
    if (name === "gs-güncelle") {
        const old = self();
        const classId = text("class1") || text("class2") || old?.classId;
        if (!classId || !getClassByID(classId))
            throw new DomainError("INVALID_CLASS", "class1 veya class2 alanından sınıfını seç.");
        await mutate("profile", (state) => updateProfile(state, { name: text("aile"), ap: Number(value("ap")), dp: Number(value("dp")), classId, spec: hasClassVariants(classId) ? old?.spec ?? "succession" : "awakening", alternatives: old?.alternatives ?? [] }));
        return { content: "Karakter bilgilerin güncellendi.", png: await renderProfileImage(s, selfPlayerId(s)), filename: "zeta-profil.png" };
    }
    if (name === "profile" || name === "profil" || name === "gs") {
        const targetId = text("üye", actor), family = text("aile").toLocaleLowerCase("tr");
        const p = family ? visiblePlayers(s).find((p) => p.name.toLocaleLowerCase("tr") === family) : s.players.find((p) => p.id === `discord:${targetId}:${s.activeGuildId}`) ?? (targetId === actor ? self() : undefined);
        if (!p)
            throw new DomainError("NOT_FOUND", "Profil bulunamadı. Önce /gs-güncelle ile karakterini kaydet.");
        if (name === "gs")
            return { embeds: [embed(p.name, getClassByID(p.classId)?.name ?? p.classId, [field("AP", p.ap), field("DP", p.dp), field("GS", p.ap + p.dp)])] };
        return { png: await renderProfileImage(s, p.id), filename: "zeta-profil.png", components: [link("Profili aç", `/members/${encodeURIComponent(p.id)}`)] };
    }
    if (name === "sıralama") {
        const top = visiblePlayers(s).sort((a, b) => b.ap + b.dp - a.ap - a.dp).slice(0, 20);
        return { embeds: [embed("GS sıralaması", top.map((p, n) => `${n + 1}. ${p.name} — ${p.ap + p.dp}`).join("\n") || "Veri yok.")], components: [link("Üyeler", "/members")] };
    }
    if (name === "hasar" || name === "dps")
        return { png: await renderShareImage(s, "ranking"), filename: "zeta-hasar.png" };
    if (name === "partiler") {
        if (!canViewParties(s))
            throw new DomainError("FORBIDDEN", "Parti görselini yalnızca parti yetkilileri oluşturabilir.");
        return { png: await renderShareImage(s, "party", latestWar().id), filename: "zeta-partiler.png" };
    }
    if (name === "savaş" || name === "savaşlar") {
        const wars = visibleWars(s).filter((w) => name === "savaşlar" || Date.parse(w.date) >= Date.now()).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 15);
        return { embeds: [embed(name === "savaş" ? "Yaklaşan savaşlar" : "Savaş geçmişi", wars.map((w) => `${w.title} · ${new Date(w.date).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })} · ${w.participantIds.length} kişi`).join("\n") || "Henüz savaş yok.")], components: [link("Savaşlar", "/wars")] };
    }
    if (name === "katılım") {
        const p = self(), info = p && playerProfile(s, p.id);
        if (!info)
            throw new DomainError("PROFILE_REQUIRED", "Önce profilini kaydet.");
        return { embeds: [embed(`${p!.name} · Katılım`, `${info.wars.length} katılım kaydı · ${info.reports.filter((r) => r.attended).length} doğrulanmış savaş`, [field("Toplam hasar", info.total("damage")), field("K / Ö", `${info.total("kills") ?? "—"} / ${info.total("deaths") ?? "—"}`)])] };
    }
    if (name === "katılım-liste") {
        const w = latestWar();
        return { embeds: [embed(w.title, w.participantIds.map((id) => s.players.find((p) => p.id === id)?.name ?? "Üye").join("\n") || "Henüz katılan yok.", [field("Katılan", w.participantIds.length), field("Kontenjan", w.capacity)])], components: warButtons(w) };
    }
    if (name === "klan") {
        const players = visiblePlayers(s), avg = players.length ? Math.round(players.reduce((sum, p) => sum + p.ap + p.dp, 0) / players.length) : "—";
        return { embeds: [embed("Guild / İttifak özeti", s.guilds.filter((g) => players.some((p) => p.guildId === g.id)).map((g) => g.name).join(" · "), [field("Üye", players.length), field("Ortalama GS", avg), field("Savaş", visibleWars(s).length)])] };
    }
    if (name === "savaş-aç") {
        requirePermission("war.manage");
        const rawDate = text("tarih"), match = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(rawDate);
        const date = match ? `${match[3]}-${match[2]}-${match[1]}T${match[4]}:${match[5]}:00+03:00` : rawDate;
        if (text("başlık").length > 80)
            throw new DomainError("INVALID_TITLE", "Başlık en fazla 80 karakter olabilir.");
        const result = await mutate("create-war", (state) => { const next = createWar(state, { title: text("başlık"), date, capacity: Number(value("max") ?? 30), tier: "T1", shared: state.scope === "alliance" }); if (text("tür") === "SIEGE")
            next.wars[0].kind = "SIEGE"; return next; });
        await publishWar(s, getWar(s, result.wars[0].id));
        return { content: "Savaş oluşturuldu ve bildirim kanalına duyuruldu.", components: [link("Savaşı aç", `/wars/${result.wars[0].id}`)] };
    }
    if (name === "partiboss" || name === "etkinlik-olustur") {
        const type = text("tip"), title = name === "partiboss" ? text("boss", "Boss partisi") : type === "kan_altari" ? "Kan Altarı" : type === "kara_tapinak" ? "Kara Tapınak" : "Parti slotları";
        const capacity = type === "kan_altari" ? 3 : Number(value("boyut") ?? 5);
        const target = notificationTarget(s);
        if (!target)
            throw new DomainError("INVALID_CONFIG", "Önce guild veya ittifak Discord kanalını ayarla.");
        await checkedChannel(target.serverId, target.channelId);
        const groupId = createHash("sha256").update(i.id).digest("hex").slice(0, 20);
        await mutate("create-group", (state) => groupAction(state, "create", { id: groupId, title, capacity, serverId: target.serverId, channelId: target.channelId }));
        const g = s.botGroups!.find((g) => g.id === groupId)!;
        const sent = await discord<{
            id: string;
        }>(`/channels/${target.channelId}/messages`, { method: "POST", body: JSON.stringify({ embeds: [groupEmbed(s, g)], components: groupButtons(g), allowed_mentions: { parse: [] }, nonce: i.id, enforce_nonce: true }) });
        await mutate("group-message", (state) => ({ ...state, revision: state.revision + 1, botGroups: state.botGroups?.map((group) => group.id === groupId ? { ...group, messageId: sent.id } : group) }));
        return { content: "Grup oluşturuldu. Katıl / Ayrıl / İptal düğmeleri bildirim kanalında. Gruplar 2 saat geçerli." };
    }
    if (name === "etkinlikler")
        return { embeds: [embed("Aktif etkinlikler", (s.botGroups ?? []).filter((g) => g.expires > Date.now()).map((g) => `${g.title} · ${g.members.length}/${g.capacity}`).join("\n") || "Aktif etkinlik yok.")] };
    if (name === "gear-eksik") {
        requirePermission("members.manage");
        const missing = await missingGearAccounts(actor, s.activeGuildId);
        let sent = 0;
        if (value("dm"))
            for (const p of missing) {
                if (!p.discordId)
                    continue;
                try {
                    const channel = await discord<{
                        id: string;
                    }>("/users/@me/channels", { method: "POST", body: JSON.stringify({ recipient_id: p.discordId }) });
                    await discord(`/channels/${channel.id}/messages`, { method: "POST", body: JSON.stringify({ content: `Zeta: GS bilgilerini güncelle: ${baseUrl()}/profile/edit`, allowed_mentions: { parse: [] }, nonce: createHash("sha256").update(i.id + p.discordId).digest("hex").slice(0, 24), enforce_nonce: true }) });
                    sent++;
                }
                catch { /* Closed DMs do not stop the remaining reminders. */ }
            }
        return { embeds: [embed("GS bilgisi eksik üyeler", missing.map((p) => p.name).join("\n") || "Tüm kayıtlı üyelerin GS bilgileri mevcut.", [field("Gönderilen DM", sent)])] };
    }
    if (name === "topla") {
        if (membership(s)?.role !== "owner")
            throw new DomainError("FORBIDDEN", "Ses taşıma için guild sahibi yetkisi gerekli.");
        if (!process.env.ZETA_VOICE_BOT_URL || !process.env.ZETA_VOICE_BOT_SECRET)
            throw new DomainError("UNAVAILABLE", "Ses botu bağlantısı henüz ayarlanmadı.");
        const source = text("kaynak"), target = text("hedef");
        for (const id of [source, target]) {
            const c = await discord<{
                guild_id: string;
                type: number;
            }>(`/channels/${id}`);
            if (c.guild_id !== i.guild_id || ![2, 13].includes(c.type))
                throw new DomainError("FORBIDDEN", "İki ses kanalı da komutun sunucusunda olmalı.");
        }
        const r = await fetch(new URL("/move", process.env.ZETA_VOICE_BOT_URL), { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.ZETA_VOICE_BOT_SECRET}` }, body: JSON.stringify({ serverId: i.guild_id, sourceChannelId: source, targetChannelId: target, operationId: i.id }), signal: AbortSignal.timeout(120000) });
        if (!r.ok)
            throw new DomainError("VOICE_ERROR", "Ses botu taşıma işlemini tamamlayamadı.");
        const result = await r.json();
        return { content: `${result.moved ?? 0} kişi taşındı; ${result.failed ?? 0} işlem tamamlanamadı.` };
    }
    return { embeds: [embed("Zeta bot komutları", COMMANDS.map((c) => `/${c.name} — ${c.description}`).join("\n"))], components: [link("Zeta panel", "/")] };
}
