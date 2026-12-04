import { membership, allianceOf, nextState, DomainError, selfPlayerId, type Workspace } from "./model";
export type BotGroup = { id: string; guildId: string; allianceId: string | null; owner: string; title: string; capacity: number; members: string[]; expires: number; serverId: string; channelId: string; messageId?: string };
export function groupAction(s: Workspace, action: "create" | "join" | "leave" | "cancel", input: { id: string; title?: string; capacity?: number; serverId?: string; channelId?: string }) {
  if (!membership(s)) throw new DomainError("FORBIDDEN", "Guild üyeliği gerekli.");
  const player = s.players.find((p) => p.id === selfPlayerId(s));
  if (!player) throw new DomainError("PROFILE_REQUIRED", "Önce karakter profilini kaydet.");
  const alliance = allianceOf(s);
  return nextState(s, "Etkinlik grubu güncellendi", (d) => {
    d.botGroups = (d.botGroups ?? []).filter((g) => g.expires > Date.now() || g.messageId);
    if (action === "create") {
      if (d.botGroups.filter((g) => g.owner === s.actorId && g.expires > Date.now()).length >= 3) throw new DomainError("LIMIT", "En fazla üç aktif grup oluşturabilirsin.");
      if (![3, 5].includes(input.capacity ?? 5) || !input.title || input.title.length > 100) throw new DomainError("INVALID_GROUP", "Geçerli başlık ve kapasite seç.");
      d.botGroups.push({ id: input.id, guildId: s.activeGuildId, allianceId: s.scope === "alliance" ? alliance?.id ?? null : null, owner: s.actorId, title: input.title, capacity: input.capacity ?? 5, members: [player.id], expires: Date.now() + 7200000, serverId: input.serverId!, channelId: input.channelId! });
      return;
    }
    const g = d.botGroups.find((g) => g.id === input.id);
    if (!g || g.expires <= Date.now() || (g.guildId !== s.activeGuildId && (!g.allianceId || g.allianceId !== alliance?.id))) throw new DomainError("FORBIDDEN", "Grup sana açık değil veya süresi doldu.");
    if (action === "cancel") {
      if (g.owner !== s.actorId && membership(s)?.role !== "owner") throw new DomainError("FORBIDDEN", "Yalnızca oluşturan veya guild sahibi iptal edebilir.");
      g.expires = 0;
    } else if (action === "leave") g.members = g.members.filter((id) => id !== player.id);
    else if (!g.members.includes(player.id)) {
      if (g.members.length >= g.capacity) throw new DomainError("FULL", "Grup dolu.");
      g.members.push(player.id);
    }
  });
}
