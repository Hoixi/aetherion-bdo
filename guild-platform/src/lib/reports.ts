import { hasPermission } from "./permissions";
import {
  getWar,
  nextState,
  DomainError,
  visibleWars,
  visiblePlayers,
  type Workspace,
} from "./model";
import { recorded } from "./command";
export type CombatReport = {
  warId: string;
  playerId: string;
  damage: number;
  castleDamage: number;
  kills: number;
  deaths: number;
  attended: boolean;
  damageTaken?: number | null;
  cc?: number | null;
  healingSelf?: number | null;
  healingAllies?: number | null;
  aliveSeconds?: number | null;
  traps?: number | null;
  killStreak?: number | null;
  combatSeconds?: number | null;
  selected?: boolean | null;
  classId?: string;
  spec?: string;
};
export function ranking(s: Workspace) {
  const valid = visibleWars(s)
    .filter(
      (w) =>
        new Date(w.date).getTime() <= Date.now() &&
        (s.reports ?? []).some((r) => r.warId === w.id),
    )
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 5);
  const ids = new Set(valid.map((w) => w.id));
  const rows = visiblePlayers(s)
    .map((player) => {
      const reports = (s.reports ?? []).filter(
        (r) => r.playerId === player.id && ids.has(r.warId),
      );
      return {
        player,
        reports: reports.length,
        damage: reports.reduce((n, r) => n + r.damage, 0),
        castleDamage: reports.reduce((n, r) => n + r.castleDamage, 0),
        kills: reports.reduce((n, r) => n + r.kills, 0),
        deaths: reports.reduce((n, r) => n + r.deaths, 0),
        attendance: reports.filter((r) => r.attended).length,
      };
    })
    .filter((r) => r.reports > 0)
    .sort(
      (a, b) =>
        b.damage - a.damage || a.player.name.localeCompare(b.player.name),
    );
  return { wars: valid, rows };
}
function importReportsImpl(s: Workspace, warId: string, csv: string) {
  const war = getWar(s, warId);
  if (
    !hasPermission(s, "report.manage") ||
    war.ownerGuildId !== s.activeGuildId
  )
    throw new DomainError(
      "FORBIDDEN",
      "Yalnızca kendi savaşının raporunu yönetebilirsin.",
    );
  const lines = csv
    .trim()
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  const base = [
    "playerId",
    "damage",
    "castleDamage",
    "kills",
    "deaths",
    "attended",
  ];
  const extraFields = [
    "damageTaken",
    "cc",
    "healingSelf",
    "healingAllies",
    "aliveSeconds",
    "traps",
    "killStreak",
    "combatSeconds",
  ] as const;
  const header = lines[0].split(",").map((h) => h.trim());
  if (
    base.some((field, i) => header[i] !== field) ||
    header
      .slice(base.length)
      .some(
        (field) => !extraFields.includes(field as (typeof extraFields)[number]),
      ) ||
    new Set(header).size !== header.length ||
    lines.length < 2 ||
    lines.length > 101
  )
    throw new DomainError(
      "INVALID_CSV",
      "CSV başlığı playerId,damage,castleDamage,kills,deaths,attended olmalı.",
    );
  const seen = new Set();
  const reports = lines.slice(1).map((line) => {
    const [playerId, ...values] = line.split(",").map((v) => v.trim());
    const [damage, castleDamage, kills, deaths, attended] = values
      .slice(0, 5)
      .map(Number);
    if (
      values.length !== header.length - 1 ||
      values.slice(0, 5).some((v) => v === "") ||
      !war.participantIds.includes(playerId) ||
      seen.has(playerId) ||
      ![damage, castleDamage, kills, deaths].every(
        (v) => Number.isSafeInteger(v) && v >= 0,
      ) ||
      ![0, 1].includes(attended)
    )
      throw new DomainError(
        "INVALID_REPORT",
        "Her oyuncu bir kez yer almalı; sayılar pozitif tam sayı, katılım 0 veya 1 olmalı.",
      );
    seen.add(playerId);
    const extra: Partial<CombatReport> = {};
    header.slice(6).forEach((field, index) => {
      const raw = values[5 + index];
      if (raw === "") {
        Object.assign(extra, { [field]: null });
        return;
      }
      const value = Number(raw);
      if (!Number.isSafeInteger(value) || value < 0)
        throw new DomainError(
          "INVALID_REPORT",
          "Ek istatistikler boş veya sıfır/pozitif tam sayı olmalı.",
        );
      Object.assign(extra, { [field]: value });
    });
    const player = s.players.find((p) => p.id === playerId);
    const character = war.characters[playerId] ?? player;
    return {
      ...extra,
      selected: war.parties.length
        ? war.parties.some((p) => p.playerIds.includes(playerId))
        : null,
      classId: character?.classId,
      spec: character?.spec,
      warId,
      playerId,
      damage,
      castleDamage,
      kills,
      deaths,
      attended: attended === 1,
    };
  });
  return nextState(s, "Savaş raporu içe aktarıldı", (d) => {
    d.reports = [
      ...(d.reports ?? []).filter((r) => r.warId !== warId),
      ...reports,
    ];
  });
}
export const importReports = recorded("importReports", importReportsImpl);
export function performancePlayers(s: Workspace) {
  const data = ranking(s);
  return visiblePlayers(s).map((p) => {
    const r = data.rows.find((r) => r.player.id === p.id);
    if (!r)
      return {
        ...p,
        damage: null,
        kills: null,
        deaths: null,
        attendance: null,
        form: null,
      };
    const attendance = data.wars.length ? r.attendance / data.wars.length : 0;
    return {
      ...p,
      damage: r.damage,
      kills: r.kills,
      deaths: r.deaths,
      attendance: Math.round(attendance * 100),
      form: Math.round(
        ((0.6 * r.kills) / (r.kills + r.deaths || 1) + 0.4 * attendance) * 100,
      ),
    };
  });
}
