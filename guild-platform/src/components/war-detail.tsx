"use client";
import { canViewParties } from "../lib/permissions";
import { useState } from "react";
import Link from "next/link";
import {
  Check,
  X,
  Clock3,
  HelpCircle,
  ChevronLeft,
  Users,
  Layers,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { visibleWars, visiblePlayers, selfPlayerId } from "../lib/model";
import { respondToWar, type responseSchema } from "../lib/war-actions";
import type { z } from "zod";
import { WarTabs } from "./war-tabs";
import { WarDiscordButton } from "./war-discord-button";
import { CharacterPortrait } from "./character-art";
import { playerHref } from "../lib/player-views";
import { getClassByID } from "../lib/classes";
import { formatDate, formatTime, EmptyState } from "./ui";
export function WarDetail({ warId }: { warId: string }) {
  const { state, run, busy } = useWorkspace();
  const war = visibleWars(state).find((w) => w.id === warId);
  if (!war)
    return (
      <EmptyState
        title="Bu savaş görünür değil"
        description="Yalnızca kendi guild ve ittifakının savaşları açılabilir."
        action={
          <Link className="button" href="/wars">
            Savaşlara dön
          </Link>
        }
      />
    );
  return (
    <WarDetailContent
      key={`${war.id}:${state.activeGuildId}`}
      warId={warId}
      busy={busy}
      state={state}
      run={run}
    />
  );
}
function WarDetailContent({
  warId,
  busy,
  state,
  run,
}: {
  warId: string;
  busy: boolean;
  state: ReturnType<typeof useWorkspace>["state"];
  run: ReturnType<typeof useWorkspace>["run"];
}) {
  const war = visibleWars(state).find((w) => w.id === warId)!;
  const self = state.players.find(
    (p) => p.id === selfPlayerId(state) && p.guildId === state.activeGuildId,
  );
  const choices = self
    ? [{ classId: self.classId, spec: self.spec }, ...self.alternatives]
    : [];
  const selected = war.characters[self?.id ?? ""] ?? choices[0];
  const [character, setCharacter] = useState(
      selected ? `${selected.classId}:${selected.spec}` : "",
    ),
    [note, setNote] = useState(war.responses?.[self?.id ?? ""]?.note ?? ""),
    [error, setError] = useState("");
  const players = visiblePlayers(state);
  const status = (id: string) =>
    war.participantIds.includes(id)
      ? "attending"
      : war.responses?.[id]?.status === "declined"
        ? "declined"
        : "unanswered";
  const assigned = new Set(war.parties.flatMap((p) => p.playerIds));
  const attending = players.filter((p) => status(p.id) === "attending"),
    declined = players.filter((p) => status(p.id) === "declined"),
    unanswered = players.filter((p) => status(p.id) === "unanswered");
  const current = self ? status(self.id) : "unanswered";
  async function respond(value: z.infer<typeof responseSchema>["status"]) {
    const [classId, spec] = character.split(":");
    const result = await run(
      (s) =>
        respondToWar(s, warId, {
          status: value,
          note,
          character: classId && spec ? { classId, spec } : undefined,
        }),
      "Katılımın kaydedildi.",
    );
    setError(result.ok ? "" : result.error);
  }
  return (
    <>
      <Link className="back-link" href="/wars">
        <ChevronLeft size={15} />
        Savaş listesi
      </Link>
      <section className="war-detail-hero">
        <div className="war-detail-top">
          <div>
            <div className="war-detail-title">
              <h1>{war.title}</h1>
              <span className="badge">{war.tier}</span>
              <span className="badge">
                {war.kind === "NODE_WAR"
                  ? "NODE WAR"
                  : war.kind === "SIEGE"
                    ? "SIEGE"
                    : "ETKİNLİK"}
              </span>
            </div>
            <p>
              <Clock3 size={14} aria-hidden="true" />
              {formatDate(war.date)} · {formatTime(war.date)}
            </p>
            {war.notes && <p className="war-detail-note">{war.notes}</p>}
          </div>
          <div className="war-response-form">
            {!self ? (
              <Link className="button" href="/profile/edit">
                Katılım için karakterini kaydet
              </Link>
            ) : state.scope === "ally" ? (
              <p className="field-hint">
                Katılımını kendi guild veya ittifak görünümünden
                değiştirebilirsin.
              </p>
            ) : (
              <>
                <div className="war-response-actions">
                  <button
                    className={`button ${current === "attending" ? "attending-active" : ""}`}
                    aria-pressed={current === "attending"}
                    disabled={busy}
                    onClick={() => respond("attending")}
                  >
                    <Check size={15} />
                    Katılıyorum
                  </button>
                  <label>
                    <span className="sr-only">
                      Savaşta kullanacağım karakter
                    </span>
                    <select
                      aria-label="Savaş karakterim"
                      value={character}
                      onChange={(e) => setCharacter(e.target.value)}
                    >
                      {choices.map((c, i) => (
                        <option
                          value={`${c.classId}:${c.spec}`}
                          key={`${c.classId}:${c.spec}:${i}`}
                        >
                          {getClassByID(c.classId)?.name} ·{" "}
                          {c.spec === "succession" ? "Succ" : "Awak"}
                          {i === 0 ? " (ana)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className={`button ${current === "declined" ? "declined-active" : ""}`}
                    aria-pressed={current === "declined"}
                    disabled={busy}
                    onClick={() => respond("declined")}
                  >
                    <X size={15} />
                    Katılmıyorum
                  </button>
                </div>
                <label className="war-response-note">
                  <span className="sr-only">Katılım notu</span>
                  <input
                    aria-label="Katılım notu"
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Not (isteğe bağlı): örn. alternatif karakterle gelebilirim"
                  />
                </label>
                <div className="war-response-footer">
                  <small>
                    Karakter ve not, katılım düğmesine bastığında kaydedilir.
                  </small>
                  {current !== "unanswered" && (
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => respond("unanswered")}
                    >
                      Bildirimi temizle
                    </button>
                  )}
                </div>
              </>
            )}
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
        <div className="war-participation-counts">
          {[
            { label: "KATILAN", value: attending.length, tone: "positive" },
            { label: "KATILMAYAN", value: declined.length, tone: "negative" },
            { label: "BİLDİRMEDİ", value: unanswered.length, tone: "" },
            {
              label: "PARTİYE SEÇİLEN",
              value: players.filter((p) => assigned.has(p.id)).length,
              tone: "selected",
            },
          ].filter((m) => m.tone !== "selected" || canViewParties(state)).map((m) => (
            <div key={m.label} className={m.tone}>
              <strong>{m.value}</strong>
              <small>{m.label}</small>
            </div>
          ))}
        </div>
      </section>
      <WarTabs warId={war.id} active="attendance" count={attending.length} />
      <WarDiscordButton war={war} />
      <div className="participation-columns">
        {[
          {
            title: "Katılanlar",
            rows: attending,
            Icon: Check,
            status: "attending",
          },
          {
            title: "Katılmayanlar",
            rows: declined,
            Icon: X,
            status: "declined",
          },
          {
            title: "Bildirmedi",
            rows: unanswered,
            Icon: HelpCircle,
            status: "unanswered",
          },
        ].map((group) => (
          <section className="participation-column" key={group.status}>
            <header>
              <h2>
                <group.Icon size={16} aria-hidden="true" />
                {group.title}
              </h2>
              <span className="badge">{group.rows.length} kişi</span>
            </header>
            {group.status === "attending" && canViewParties(state) && (
              <div className="participation-guild-counts">
                <span>
                  <Layers size={12} aria-hidden="true" />
                  {group.rows.filter((p) => !assigned.has(p.id)).length}{" "}
                  seçilmedi
                </span>
                {state.guilds
                  .filter((g) => group.rows.some((p) => p.guildId === g.id))
                  .map((g) => (
                    <span className="member-guild-tag" key={g.id}>
                      {g.tag}{" "}
                      {group.rows.filter((p) => p.guildId === g.id).length}
                    </span>
                  ))}
              </div>
            )}
            <div className="participation-list">
              {group.rows.map((p) => {
                const party = war.parties.find((group) =>
                  group.playerIds.includes(p.id),
                );
                const c = war.characters[p.id] ?? p;
                return (
                  <div className="participation-player" key={p.id}>
                    <Link href={playerHref(p.id)}>
                      <CharacterPortrait classId={c.classId} spec={c.spec} />
                      <span>
                        <strong>{p.name}</strong>
                        {war.responses?.[p.id]?.note && (
                          <small>{war.responses[p.id].note}</small>
                        )}
                      </span>
                    </Link>
                    {group.status === "attending" && canViewParties(state) && (
                      <span
                        className={`selection-badge ${party ? "is-selected" : ""}`}
                      >
                        {party?.name ?? "Seçilmedi"}
                      </span>
                    )}
                    <span className="member-guild-tag">
                      {state.guilds.find((g) => g.id === p.guildId)?.tag}
                    </span>
                    <span className="participation-gear">{p.ap + p.dp}</span>
                  </div>
                );
              })}
              {!group.rows.length && (
                <div className="participation-empty">
                  <Users size={20} aria-hidden="true" />
                  <p>Bu grupta henüz oyuncu yok.</p>
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
      <p className="field-hint section-block">
        Sayılar seçili guild/ittifak görünümünden hesaplanır. Partiye atanmamış
        bir oyuncu katılım bildirmiş olabilir.
      </p>
    </>
  );
}
