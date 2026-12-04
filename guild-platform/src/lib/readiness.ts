import { playerProfile } from "./player-views";
import { visibleWars, type Workspace } from "./model";
import type { CombatReport } from "./reports";
export function playerReadiness(s: Workspace, playerId: string) {
  const profile = playerProfile(s, playerId);
  if (!profile) return null;
  const history = visibleWars(s)
    .filter(
      (w) =>
        Date.parse(w.date) <= Date.now() &&
        (s.reports ?? []).some((r) => r.warId === w.id),
    )
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 10)
    .map((war) => {
      const report = (s.reports ?? []).find(
        (r) => r.warId === war.id && r.playerId === playerId,
      );
      const selected =
        report && Object.prototype.hasOwnProperty.call(report, "selected")
          ? (report.selected ?? null)
          : war.parties.length
            ? war.parties.some((p) => p.playerIds.includes(playerId))
            : null;
      return {
        war,
        report,
        selected,
        registered: war.participantIds.includes(playerId),
      };
    });
  const verified = history.filter((row) => row.selected === true && row.report);
  const arrived = verified.filter((row) => row.report!.attended).length;
  const recent = profile.reports.slice(0, 5);
  const avg = (key: keyof CombatReport) => {
    const values = recent
      .map((r) => r[key])
      .filter((v): v is number => typeof v === "number");
    return values.length
      ? values.reduce((a, b) => a + b, 0) / values.length
      : null;
  };
  const timed = recent.filter(
    (r) => typeof r.combatSeconds === "number" && r.combatSeconds > 0,
  );
  return {
    ...profile,
    history,
    selectedCount: history.filter((row) => row.selected).length,
    verified: verified.length,
    arrived,
    noShow: verified.length - arrived,
    reliability: verified.length
      ? Math.round((arrived / verified.length) * 100)
      : null,
    recent,
    avg,
    dps: timed.length
      ? timed.reduce((sum, r) => sum + r.damage, 0) /
        timed.reduce((sum, r) => sum + r.combatSeconds!, 0)
      : null,
  };
}
