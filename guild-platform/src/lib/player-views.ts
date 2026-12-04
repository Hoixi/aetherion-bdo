import {
  accessibleGuildIds,
  visibleWars,
  selfPlayerId,
  membership,
  type Workspace,
  type Player,
  type Role,
} from "./model";
export const playerHref = (id: string) => `/members/${encodeURIComponent(id)}`;
export function playerRole(s: Workspace, p: Player): Role {
  return p.id === selfPlayerId(s) && p.guildId === s.activeGuildId
    ? (membership(s)?.role ?? "member")
    : ["owner", "commander", "member"].includes(p.siteRole ?? "")
      ? p.siteRole!
      : "member";
}
export const roleName = (role: Role) =>
  role === "owner" ? "Guild sahibi" : role === "commander" ? "Subay" : "Üye";
export function memberRoleInfo(s: Workspace, p: Player) {
  const base = playerRole(s, p);
  const id = p.id === selfPlayerId(s) ? membership(s)?.roleId : p.siteRoleId;
  const role = s.roles?.find((r) => r.id === id && r.guildId === p.guildId);
  return {
    name: role?.name ?? roleName(base),
    color:
      role?.color ??
      (base === "owner"
        ? "#eac47e"
        : base === "commander"
          ? "#bdcaff"
          : "#a9c9ef"),
    base,
  };
}
export function playerProfile(s: Workspace, id: string) {
  const player = s.players.find(
    (p) => p.id === id && accessibleGuildIds(s).includes(p.guildId),
  );
  if (!player) return null;
  const wars = visibleWars(s)
    .filter((w) => w.participantIds.includes(id))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const ids = new Set(wars.map((w) => w.id));
  const reports = (s.reports ?? [])
    .filter((r) => r.playerId === id && ids.has(r.warId))
    .sort(
      (a, b) =>
        Date.parse(wars.find((w) => w.id === b.warId)!.date) -
        Date.parse(wars.find((w) => w.id === a.warId)!.date),
    );
  const total = (key: "damage" | "castleDamage" | "kills" | "deaths") =>
    reports.reduce((sum, r) => sum + r[key], 0);
  const best = [...reports].sort((a, b) => b.damage - a.damage)[0];
  const classes = new Map<string, number>();
  for (const r of reports) {
    const w = wars.find((w) => w.id === r.warId)!;
    const classId = r.classId ?? w.characters[id]?.classId ?? player.classId;
    classes.set(classId, (classes.get(classId) ?? 0) + 1);
  }
  return {
    player,
    wars,
    reports,
    total,
    best,
    classes: [...classes.entries()].sort((a, b) => b[1] - a[1]),
    hasClassSnapshots: reports.every(
      (r) => r.classId || wars.find((w) => w.id === r.warId)?.characters[id],
    ),
  };
}
export function reportPlayers(s: Workspace, warId: string) {
  const ids = accessibleGuildIds(s);
  const visible = new Map(
    s.players.filter((p) => ids.includes(p.guildId)).map((p) => [p.id, p]),
  );
  const war = visibleWars(s).find((w) => w.id === warId);
  if (!war) return [];
  return (s.reports ?? [])
    .filter((r) => r.warId === warId && visible.has(r.playerId))
    .map((r) => ({
      report: r,
      player: {
        ...visible.get(r.playerId)!,
        ...(war.characters[r.playerId] ?? {}),
        ...(r.classId ? { classId: r.classId } : {}),
        ...(r.spec ? { spec: r.spec } : {}),
      },
    }));
}
