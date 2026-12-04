import { hasPermission, type Permission } from "./permissions";
import { z } from "zod";
import {
  getWar,
  nextState,
  DomainError,
  assignPlayer,
  selfPlayerId,
  membership,
  registerPlayer,
  accessibleGuildIds,
  type Workspace,
} from "./model";
import { recorded } from "./command";
function ownWar(
  s: Workspace,
  id: string,
  permission: Permission = "war.manage",
) {
  const w = getWar(s, id);
  if (!hasPermission(s, permission) || w.ownerGuildId !== s.activeGuildId)
    throw new DomainError("FORBIDDEN", "Kendi savaşının yöneticisi olmalısın.");
  return w;
}
export const warEditSchema = z.object({
  title: z.string().trim().min(3).max(80),
  date: z.string().refine((v) => Number.isFinite(Date.parse(v))),
  capacity: z.number().int().min(1).max(100),
  notes: z.string().max(1000),
  result: z.enum(["win", "loss", "draw"]).optional(),
});
function updateWarImpl(
  s: Workspace,
  id: string,
  input: z.infer<typeof warEditSchema>,
) {
  const w = ownWar(s, id),
    v = warEditSchema.parse(input);
  if (new Set(w.parties.flatMap((p) => p.playerIds)).size > v.capacity)
    throw new DomainError(
      "WAR_CAPACITY",
      "Kapasite atanmış oyuncu sayısından az olamaz.",
    );
  return nextState(s, "Savaş bilgileri güncellendi", (d) =>
    Object.assign(
      d.wars.find((w) => w.id === id)!,
      v,
      { date: new Date(v.date).toISOString(), result: v.result },
    ),
  );
}
function deleteWarImpl(s: Workspace, id: string) {
  ownWar(s, id);
  return nextState(s, "Savaş silindi", (d) => {
    d.wars = d.wars.filter((w) => w.id !== id);
    d.reports = (d.reports ?? []).filter((r) => r.warId !== id);
  });
}
function autoAssignImpl(s: Workspace, id: string) {
  const war = ownWar(s, id, "party.manage");
  const assigned = new Set(war.parties.flatMap((p) => p.playerIds));
  let next = s;
  const pool = war.participantIds
    .filter((pid) => !assigned.has(pid))
    .map((pid) => s.players.find((p) => p.id === pid))
    .filter((p) => !!p)
    .sort((a, b) => b!.ap + b!.dp - (a!.ap + a!.dp));
  for (const player of pool) {
    const current = getWar(next, id);
    if (
      new Set(current.parties.flatMap((p) => p.playerIds)).size >=
      current.capacity
    )
      break;
    const target = current.parties
      .filter((p) => p.playerIds.length < p.capacity)
      .sort(
        (a, b) =>
          a.playerIds.length / a.capacity - b.playerIds.length / b.capacity,
      )[0];
    if (!target) break;
    next = assignPlayer(next, id, player!.id, target.id);
  }
  return next;
}
export const updateWar = recorded("updateWar", updateWarImpl);
export const deleteWar = recorded("deleteWar", deleteWarImpl);
export const autoAssign = recorded("autoAssign", autoAssignImpl);
export const responseSchema = z.object({
  status: z.enum(["attending", "declined", "unanswered"]),
  note: z.string().trim().max(300),
  character: z.object({ classId: z.string(), spec: z.string() }).optional(),
});
function respondToWarImpl(
  s: Workspace,
  id: string,
  input: z.infer<typeof responseSchema>,
) {
  const war = getWar(s, id),
    v = responseSchema.parse(input);
  if (!membership(s) || s.scope === "ally")
    throw new DomainError(
      "FORBIDDEN",
      "Kendi guild veya ittifak görünümüne dön.",
    );
  const player = s.players.find(
    (p) => p.id === selfPlayerId(s) && p.guildId === s.activeGuildId,
  );
  if (!player)
    throw new DomainError(
      "PROFILE_REQUIRED",
      "Önce karakter profilini kaydet.",
    );
  const character = v.character ?? {
    classId: player.classId,
    spec: player.spec,
  };
  if (
    ![
      { classId: player.classId, spec: player.spec },
      ...player.alternatives,
    ].some((c) => c.classId === character.classId && c.spec === character.spec)
  )
    throw new DomainError(
      "INVALID_CHARACTER",
      "Kayıtlı ana veya alternatif karakterlerinden birini seç.",
    );
  return nextState(s, "Savaş katılımı güncellendi", (d) => {
    const w = d.wars.find((w) => w.id === war.id)!;
    w.responses ??= {};
    if (v.status === "unanswered") delete w.responses[player.id];
    else w.responses[player.id] = { status: v.status, note: v.note };
    w.participantIds = w.participantIds.filter((pid) => pid !== player.id);
    if (v.status === "attending") {
      w.participantIds.push(player.id);
      w.characters[player.id] = character;
    } else
      for (const party of w.parties) {
        party.playerIds = party.playerIds.filter((pid) => pid !== player.id);
        if (party.leaderId === player.id) party.leaderId = null;
      }
  });
}
export const respondToWar = recorded("respondToWar", respondToWarImpl);
function registerByDiscordImpl(s: Workspace, warId: string, discordId: string) {
  z.string()
    .regex(/^\d{17,20}$/)
    .parse(discordId);
  const war = getWar(s, warId);
  const allowed = war.allianceId ? accessibleGuildIds(s) : [s.activeGuildId];
  const player = s.players.find(
    (p) =>
      allowed.includes(p.guildId) &&
      p.id === `discord:${discordId}:${p.guildId}`,
  );
  if (!player)
    throw new DomainError(
      "PLAYER_NOT_FOUND",
      "Bu guild veya ittifakta bu Discord hesabına bağlı oyuncu bulunamadı.",
    );
  return registerPlayer(s, warId, player.id);
}
export const registerByDiscord = recorded(
  "registerByDiscord",
  registerByDiscordImpl,
);
