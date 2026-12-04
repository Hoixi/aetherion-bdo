"use client";
import Link from "next/link";
import { X, Check, Shield, ArrowUpRight } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { type War, selectCharacter, editableWar, assignPlayer } from "../lib/model";
import { playerReadiness } from "../lib/readiness";
import { performancePlayers } from "../lib/reports";
import { getClassByID } from "../lib/classes";
import { playerHref } from "../lib/player-views";
import { CharacterPortrait } from "./character-art";
import { ClassIcon, formatMetric } from "./ui";
export function RosterPlayerPanel({
  war,
  playerId,
  onClose,
}: {
  war: War;
  playerId: string;
  onClose: () => void;
}) {
  const { state, run } = useWorkspace();
  const info = playerReadiness(state, playerId);
  if (!info) return null;
  const p = info.player;
  const character = war.characters[p.id] ?? p;
  const choices = [{ classId: p.classId, spec: p.spec }, ...p.alternatives];
  const performance = performancePlayers(state).find((row) => row.id === p.id);
  const guild = state.guilds.find((g) => g.id === p.guildId);
  const ratio = info.avg("deaths")
    ? ((info.avg("kills") ?? 0) / info.avg("deaths")!).toLocaleString("tr-TR", {
        maximumFractionDigits: 2,
      })
    : "—";
  return (
    <section
      className="roster-player-panel"
      aria-label={`${p.name} oyuncu detayları`}
    >
      <header>
        <CharacterPortrait classId={p.classId} spec={p.spec} />
        <div>
          <div className="member-name-row">
            <Link href={playerHref(p.id)}>{p.name}</Link>
            <span className="member-guild-tag">{guild?.tag}</span>
          </div>
          <p>
            {getClassByID(p.classId)?.name} ·{" "}
            {p.spec === "succession" ? "Succession" : "Awakening"}
          </p>
          <small>
            {p.ap}/{p.dp} · GS {p.ap + p.dp}
          </small>
        </div>
        <button
          className="icon-button small"
          aria-label="Oyuncu detayını kapat"
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </header>
      <div className="roster-panel-section">
        <h3>Bu savaşa hangi karakterle?</h3>
        {editableWar(state, war) && <details className="pool-assignment-options"><summary>Partiye taşı / havuza al</summary><div className="button-row">{war.parties.map((party) => <button className="button" key={party.id} disabled={party.playerIds.length >= party.capacity && !party.playerIds.includes(p.id)} onClick={() => run((s) => assignPlayer(s, war.id, p.id, party.id), "Oyuncu taşındı.")}>{party.name} · {party.playerIds.length}/{party.capacity}</button>)}<button className="button" onClick={() => run((s) => assignPlayer(s, war.id, p.id, null), "Oyuncu havuza alındı.")}>Havuza al</button></div></details>}
        <p>
          {war.parties.some((group) => group.playerIds.includes(p.id))
            ? "Seçim parti atamasına da uygulanır."
            : "Henüz partide değil; seçim katılım kaydına yazılır."}
        </p>
        <div className="roster-character-options">
          {choices.map((c, i) => (
            <button
              key={`${c.classId}:${c.spec}:${i}`}
              aria-pressed={
                character.classId === c.classId && character.spec === c.spec
              }
              disabled={!editableWar(state, war)}
              onClick={() =>
                run(
                  (s) => selectCharacter(s, war.id, p.id, c),
                  "Savaş karakteri güncellendi.",
                )
              }
            >
              <ClassIcon classId={c.classId} />
              <span>
                {getClassByID(c.classId)?.name}
                <small>
                  {c.spec === "succession" ? "Succession" : "Awakening"}
                </small>
              </span>
              <em>{i === 0 ? "Ana" : "Alt " + i}</em>
              {character.classId === c.classId && character.spec === c.spec && (
                <Check size={13} />
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="roster-panel-section">
        <h3>Katılım güvenilirliği · son 10</h3>
        <div className="readiness-summary">
          <strong>
            {info.reliability === null ? "—" : `%${info.reliability}`}
          </strong>
          <p>
            {info.verified
              ? `${info.verified} doğrulanmış seçim · ${info.arrived} geldi · ${info.noShow} gelmedi`
              : "Seçim ve gerçekleşen katılımın birlikte kayıtlı olduğu rapor henüz yok."}
          </p>
        </div>
        <p className="field-hint">Eksik raporlar “gelmedi” sayılmaz.</p>
      </div>
      <div className="roster-panel-section">
        <h3>Son savaşlar</h3>
        <div className="readiness-history">
          {info.history.slice(0, 5).map((row) => {
            const tone = row.report?.attended
              ? "arrived"
              : row.selected && row.report && !row.report.attended
                ? "missed"
                : row.selected
                  ? "pending"
                  : "unselected";
            const label =
              tone === "arrived"
                ? "Savaşa geldi"
                : tone === "missed"
                  ? "Seçildi, gelmedi"
                  : tone === "pending"
                    ? "Seçildi, rapor yok"
                    : row.registered
                      ? "Başvurdu, seçilmedi"
                      : "Katılım kaydı yok";
            return (
              <Link
                href={`/wars/${row.war.id}`}
                key={row.war.id}
                className={tone}
              >
                <i />
                <span title={row.war.title}>{row.war.title}</span>
                <small>
                  {new Date(row.war.date).toLocaleDateString("tr-TR", {
                    day: "numeric",
                    month: "short",
                    timeZone: "Europe/Istanbul",
                  })}
                </small>
                <em>{label}</em>
              </Link>
            );
          })}
          {!info.history.length && <p>Henüz raporlu savaş yok.</p>}
        </div>
      </div>
      <div className="roster-panel-section">
        <h3>Form · son 5 rapor</h3>
        <div className="roster-form-score">
          <strong>{performance?.form ?? "—"}</strong>
          <small>{info.recent.length} rapor · 0–100</small>
        </div>
        <dl className="roster-form-metrics">
          {[
            { label: "Ort. öldürme", value: info.avg("kills") },
            { label: "Ort. ölüm", value: info.avg("deaths") },
            { label: "K/Ö", value: ratio },
            { label: "Ort. seri", value: info.avg("killStreak") },
            { label: "Ort. hasar", value: info.avg("damage") },
            { label: "Ort. alınan", value: info.avg("damageTaken") },
            { label: "Ort. kale", value: info.avg("castleDamage") },
            {
              label: "DPS",
              value: info.dps === null ? null : formatMetric(info.dps) + "/sn",
            },
            { label: "Ort. iyileştirme", value: info.avg("healingSelf") },
            { label: "Ort. CC", value: info.avg("cc") },
            {
              label: "En çok öldürme",
              value: info.recent.length
                ? Math.max(...info.recent.map((r) => r.kills))
                : null,
            },
            {
              label: "En çok hasar",
              value: info.recent.length
                ? Math.max(...info.recent.map((r) => r.damage))
                : null,
            },
          ].map((m) => (
            <div key={m.label}>
              <dt>{m.label}</dt>
              <dd>
                {m.value === null
                  ? "—"
                  : typeof m.value === "string"
                    ? m.value
                    : formatMetric(m.value)}
              </dd>
            </div>
          ))}
        </dl>
        <p className="field-hint">
          DPS için ölçüm süresi gerekir. Ek ölçümler, alanı kayıtlı olan
          raporlardan hesaplanır.
        </p>
      </div>
      <footer>
        <Link className="text-link" href={playerHref(p.id)}>
          <Shield size={13} />
          Oyuncu profili
          <ArrowUpRight size={13} />
        </Link>
      </footer>
    </section>
  );
}
