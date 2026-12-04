"use client";
import { canViewParties, hasPermission } from "../lib/permissions";
import Link from "next/link";
import { WarSettings } from "./war-settings";
import { WarTabs } from "./war-tabs";
import { useState, useMemo } from "react";
import {
  Plus,
  Search,
  CalendarDays,
  Clock3,
  Network,
  ChevronLeft,
  Users,
  Shield,
  Image as ImageIcon,
  Download,
  UserPlus,
  Pencil,
} from "lucide-react";
import { registerByDiscord } from "../lib/war-actions";
import { RosterPlayerPanel } from "./roster-player-panel";
import { performancePlayers } from "../lib/reports";
import { playerReadiness } from "../lib/readiness";
import { useWorkspace } from "./workspace-provider";
import {
  accessibleGuildIds,
  selectedGuildIds,
  visibleWars,
  visiblePlayers,
  editableWar,
  assignPlayer,
  registerPlayer,
  type Party,
  type War,
} from "../lib/model";
import {
  EmptyState,
  formatDate,
  formatTime,
  PlayerName,
  PartyIcon,
  downloadJson,
} from "./ui";
import { PartyCard } from "./party-card";
import { CharacterBackdrop } from "./character-art";
import { getClassByID } from "../lib/classes";
export function WarsPage() {
  const { state, setModal } = useWorkspace();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const wars = visibleWars(state).filter(
    (w) =>
      (kind === "all" || w.kind === kind) &&
      w.title.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SAVAŞ TAKVİMİ</div>
          <h1>Bir sonraki hedef.</h1>
          <p>Guild’inin etkinlikleri ve ittifakınla paylaşılan operasyonlar.</p>
        </div>
        {hasPermission(state, "war.manage") && (
          <button
            className="button primary"
            onClick={() => setModal({ type: "war" })}
          >
            <Plus size={18} aria-hidden="true" />
            Savaş oluştur
          </button>
        )}
      </div>
      <div className="filter-bar">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <input
            aria-label="Savaş ara"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Savaş adı ara…"
          />
        </label>
        <div className="filter-tabs" role="group" aria-label="Savaş türü">
          {[
            ["all", "Hepsi"],
            ["NODE_WAR", "Node War"],
            ["SIEGE", "Siege"],
            ["EVENT", "Etkinlik"],
          ].map(([value, label]) => (
            <button
              className={kind === value ? "active" : ""}
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
              key={value}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {!wars.length ? (
        <EmptyState
          title="Bu görünümde savaş yok"
          description="Filtreyi değiştir veya guild’in için yeni bir etkinlik oluştur."
        />
      ) : (
        <div className="war-list">
          {wars.map((w) => (
            <article className="war-list-card" key={w.id}>
              <div className="war-date-tile">
                <span>
                  {new Date(w.date).toLocaleDateString("tr-TR", {
                    month: "short",
                    timeZone: "Europe/Istanbul",
                  })}
                </span>
                <strong>
                  {new Date(w.date).toLocaleDateString("tr-TR", {
                    day: "2-digit",
                    timeZone: "Europe/Istanbul",
                  })}
                </strong>
              </div>
              <div className="war-list-details">
                <div className="war-list-badges">
                  <span className="badge">
                    {w.kind === "NODE_WAR" ? "Node War" : "Guild etkinliği"}
                  </span>
                  <span className="badge subtle">{w.tier}</span>
                  {w.allianceId && (
                    <span className="badge subtle">
                      <Network size={12} aria-hidden="true" />
                      Ortak savaş
                    </span>
                  )}
                </div>
                <h2>
                  <Link href={`/wars/${w.id}`}>{w.title}</Link>
                </h2>
                <p>
                  <Clock3 size={14} aria-hidden="true" />
                  {formatTime(w.date)} · {w.participantIds.length} katılım ·{" "}
                  {w.capacity} kişilik kadro
                </p>
              </div>
              <Link className="button" href={`/wars/${w.id}`}>
                Savaşı aç
              </Link>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function WarRoster({ warId }: { warId: string }) {
  const { state, run, setModal } = useWorkspace();
  const war = visibleWars(state).find((w) => w.id === warId);
  const [q, setQ] = useState("");
  const [showAssigned, setShowAssigned] = useState(false);
  const [preview, setPreview] = useState(false);
  const [discordId, setDiscordId] = useState("");
  const [registerError, setRegisterError] = useState("");
  const [inspected, setInspected] = useState<string | null>(null);
  const [poolSort, setPoolSort] = useState("gear");
  const performance = useMemo(
    () => new Map(performancePlayers(state).map((p) => [p.id, p])),
    [state],
  );
  const reliability = useMemo(
    () =>
      new Map(
        visiblePlayers(state).map((p) => [
          p.id,
          playerReadiness(state, p.id)?.reliability,
        ]),
      ),
    [state],
  );
  if (!war)
    return (
      <EmptyState
        title="Bu savaş görünür değil"
        description="Özel veya ittifakınıza ait olmayan bir savaş bağlantısı açtınız."
        action={
          <Link className="button" href="/wars">
            Savaşlara dön
          </Link>
        }
      />
    );
  if (!canViewParties(state)) return <EmptyState title="Partiler yalnızca yetkililere açık" description="Parti listesi Discord kanalında paylaşıldığında görüntüleyebilirsin." />;
  const ids = selectedGuildIds(state);
  const editable = editableWar(state, war);
  const assigned = new Set(war.parties.flatMap((p) => p.playerIds));
  const pool = visiblePlayers(state)
    .filter(
      (p) =>
        war.participantIds.includes(p.id) &&
        (showAssigned || !assigned.has(p.id)) &&
        `${p.name} ${getClassByID(p.classId)?.name}`
          .toLocaleLowerCase("tr")
          .includes(q.toLocaleLowerCase("tr")),
    )
    .sort((a, b) =>
      poolSort === "form"
        ? (performance.get(b.id)?.form ?? -1) -
          (performance.get(a.id)?.form ?? -1)
        : poolSort === "confidence"
          ? (reliability.get(b.id) ?? -1) - (reliability.get(a.id) ?? -1)
          : poolSort === "class"
            ? (getClassByID(a.classId)?.name ?? "").localeCompare(
                getClassByID(b.classId)?.name ?? "",
                "tr",
              )
            : poolSort === "name"
              ? a.name.localeCompare(b.name, "tr")
              : b.ap + b.dp - (a.ap + a.dp),
    );
  const parties = war.parties.filter(
    (p) => state.scope === "alliance" || ids.includes(p.guildId),
  );
  const candidates = state.players.filter(
    (p) =>
      (war.allianceId
        ? accessibleGuildIds(state)
        : [state.activeGuildId]
      ).includes(p.guildId) && !war.participantIds.includes(p.id),
  );
  return (
    <>
      <Link className="back-link" href="/wars">
        <ChevronLeft size={16} aria-hidden="true" />
        Savaşlara dön
      </Link>
      <div className="page-heading roster-page-heading">
        <div>
          <div className="eyebrow">PARTİ KURULUMU · {war.tier}</div>
          <h1>{war.title}</h1>
          <p>
            <CalendarDays size={15} aria-hidden="true" />
            {formatDate(war.date)} · {formatTime(war.date)} · {assigned.size}/
            {war.capacity} oyuncu atandı
          </p>
        </div>
        <div className="button-row">
          <Link className="button" href={`/share?kind=party&warId=${war.id}`}>
            PNG ve Discord
          </Link>
          <button
            className="button"
            onClick={() => setPreview((v) => !v)}
            aria-pressed={preview}
          >
            <ImageIcon size={16} aria-hidden="true" />
            {preview ? "Düzenlemeye dön" : "Görsel önizle"}
          </button>
          {editable && (
            <button
              className="button primary"
              onClick={() => setModal({ type: "party", warId: war.id })}
            >
              <Plus size={16} aria-hidden="true" />
              Yeni parti
            </button>
          )}
        </div>
      </div>
      <WarTabs warId={war.id} active="parties" />
      <WarSettings war={war} />
      {!editable && (
        <div className="read-only-notice">
          <Shield size={16} aria-hidden="true" />
          Müttefik görünümü salt okunurdur. Paylaşılan oyuncuları ve kadroyu
          inceleyebilirsin.
        </div>
      )}
      {preview ? (
        <RosterPreview war={war} parties={parties} />
      ) : (
        <div className="roster-layout">
          <div className="roster-sidebar">
            <aside className="player-pool">
              <div className="pool-heading">
                <div>
                  <h2>Oyuncu havuzu</h2>
                  <span>
                    {pool.length} oyuncu · {war.participantIds.length} katılımcı
                  </span>
                </div>
                <Users size={19} aria-hidden="true" />
              </div>
              <label className="search-field compact">
                <Search size={17} aria-hidden="true" />
                <input
                  aria-label="Oyuncu veya sınıf ara"
                  placeholder="İsim veya class…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </label>
              <label className="check-field compact">
                <input
                  type="checkbox"
                  checked={showAssigned}
                  onChange={(e) => setShowAssigned(e.target.checked)}
                />
                <span>Atananları da göster</span>
              </label>
              {editable && candidates.length > 0 && (
                <label className="add-participant">
                  <UserPlus size={16} aria-hidden="true" />
                  <select
                    aria-label="Katılım listesine oyuncu ekle"
                    value=""
                    onChange={(e) => {
                      if (e.target.value)
                        run(
                          (s) => registerPlayer(s, war.id, e.target.value),
                          "Oyuncu katılım listesine eklendi.",
                        );
                    }}
                  >
                    <option value="">Katılım listesine ekle</option>
                    {candidates.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {editable && (
                <form
                  className="pool-force-registration"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const result = await run(
                      (s) => registerByDiscord(s, war.id, discordId),
                      "Oyuncu katılım listesine eklendi.",
                    );
                    setRegisterError(result.ok ? "" : result.error);
                    if (result.ok) setDiscordId("");
                  }}
                >
                  <label>
                    <span className="sr-only">Discord ID ile katılım ekle</span>
                    <input
                      aria-label="Discord ID ile katılım ekle"
                      value={discordId}
                      onChange={(e) => setDiscordId(e.target.value)}
                      placeholder="Discord ID ile katıl at"
                      pattern="[0-9]{17,20}"
                      required
                      inputMode="numeric"
                    />
                  </label>
                  <button className="button" type="submit">
                    Katıl at
                  </button>
                </form>
              )}
              {registerError && (
                <p className="field-error" role="alert">
                  {registerError}
                </p>
              )}
              <div
                className="pool-sort-tabs"
                role="group"
                aria-label="Oyuncu havuzunu sırala"
              >
                {[
                  { id: "gear", label: "Gear" },
                  { id: "form", label: "Form" },
                  { id: "confidence", label: "Güven" },
                  { id: "class", label: "Sınıf" },
                  { id: "name", label: "İsim" },
                ].map((t) => (
                  <button
                    key={t.id}
                    className={poolSort === t.id ? "active" : ""}
                    aria-pressed={poolSort === t.id}
                    onClick={() => setPoolSort(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="pool-list" onDragOver={(e) => { if (editable) e.preventDefault(); }} onDrop={(e) => { if (!editable) return; e.preventDefault(); const id = e.dataTransfer.getData("application/nodebase-player"); if (id) void run((s) => assignPlayer(s, war.id, id, null), "Oyuncu havuza taşındı."); }}>
                {!pool.length && (
                  <p className="pool-empty">
                    {q
                      ? "Aramaya uygun oyuncu yok."
                      : "Bu görünümde atanmamış oyuncu yok."}
                  </p>
                )}
                {pool.map((p) => {
                  const selected = war.characters[p.id];
                  return (
                    <div className="pool-player-entry" key={p.id}>
                    <article
                      className={`pool-player${inspected === p.id ? " is-inspected" : ""}`}
                      draggable={editable}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "application/nodebase-player",
                          p.id,
                        );
                        e.dataTransfer.effectAllowed = "move";
                      }}
                    >
                      <CharacterBackdrop classId={selected?.classId ?? p.classId} spec={selected?.spec ?? p.spec} />
                      <button
                        className="pool-player-open"
                        aria-label={`${p.name} bilgilerini göster`}
                        onClick={() => setInspected((id) => id === p.id ? null : p.id)}
                      >
                        <PlayerName player={p} />
                      </button>
                      <div className="pool-player-meta">
                        <span>
                          {state.guilds.find((g) => g.id === p.guildId)?.tag}
                        </span>
                        <span>
                          {p.ap}/{p.dp}
                        </span>
                        <span>
                          {performance.get(p.id)?.form == null
                            ? "Form yok"
                            : `Form ${performance.get(p.id)!.form}`}
                        </span>
                        <span>
                          Güven{" "}
                          {reliability.get(p.id) == null
                            ? "—"
                            : "%" + reliability.get(p.id)}
                        </span>
                      </div>
                      {selected && (
                        <span className="selected-character">
                          Seçilen: {getClassByID(selected.classId)?.name} ·{" "}
                          {selected.spec}
                        </span>
                      )}
                      {editable && (
                        <div className="pool-player-actions">
                          <button
                            className="icon-button small"
                            aria-label={`${p.name} karakterini seç`}
                            onClick={() =>
                              setModal({
                                type: "character",
                                warId: war.id,
                                playerId: p.id,
                              })
                            }
                          >
                            <Pencil size={14} />
                          </button>
                        </div>
                      )}
                    </article>
                    {inspected === p.id && <RosterPlayerPanel war={war} playerId={p.id} onClose={() => setInspected(null)} />}
                    </div>
                  );
                })}
              </div>
            </aside>
          </div>
          <section className="roster-parties" aria-label="Savaş partileri">
            {!parties.length ? (
              <EmptyState
                title="İlk görev grubunu oluştur"
                description="Hazır şablonla başla; ikon, renk, rol ve kapasiteyi kendi düzenine göre ayarla."
                action={
                  editable ? (
                    <button
                      className="button primary"
                      onClick={() => setModal({ type: "party", warId: war.id })}
                    >
                      Parti oluştur
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <div className="roster-party-grid">
                {parties.map((p) => (
                  <PartyCard
                    party={p}
                    war={war}
                    key={p.id}
                    onInspect={(id) => { setShowAssigned(true); setQ(""); setInspected(id); }}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
function RosterPreview({ war, parties }: { war: War; parties: Party[] }) {
  const { state } = useWorkspace();
  const alliance = state.alliances.find((a) => a.id === war.allianceId);
  return (
    <section
      className="roster-preview"
      aria-label="İkon ve renklerle paylaşım önizlemesi"
    >
      <div className="preview-heading">
        <div>
          <span className="eyebrow">
            {alliance?.name ||
              state.guilds.find((g) => g.id === war.ownerGuildId)?.name}
          </span>
          <h2>{war.title}</h2>
          <p>
            {formatDate(war.date)} · {formatTime(war.date)} · {war.tier}
          </p>
        </div>
        <span className="preview-brand">Zeta</span>
      </div>
      <div className="preview-party-grid">
        {parties.map((p) => (
          <article key={p.id} className="preview-party">
            <header>
              <PartyIcon icon={p.icon} color={p.color} />
              <div>
                <h3>{p.name}</h3>
                <small>
                  {p.playerIds.length}/{p.capacity}
                </small>
              </div>
            </header>
            {p.playerIds.map((id, i) => (
              <div key={id}>
                <span>{i + 1}</span>
                <strong>{state.players.find((p) => p.id === id)?.name}</strong>
                <small>
                  {
                    state.guilds.find(
                      (g) =>
                        g.id ===
                        state.players.find((p) => p.id === id)?.guildId,
                    )?.tag
                  }
                </small>
              </div>
            ))}
          </article>
        ))}
      </div>
      <div className="preview-footer">
        <span>Black Desert · Guild operasyonları</span>
        <button
          className="button subtle"
          onClick={() =>
            downloadJson(
              {
                warId: war.id,
                title: war.title,
                parties: parties.map((p) => ({
                  ...p,
                  players: p.playerIds.map(
                    (id) => state.players.find((p) => p.id === id)?.name,
                  ),
                })),
              },
              `nodebase-${war.id}.json`,
            )
          }
        >
          <Download size={15} aria-hidden="true" />
          Kadro verisini indir
        </button>
      </div>
      <p className="field-hint">
        PNG ve Discord düğmesinden wallpaper arka planlı görseli oluşturabilir,
        indirebilir ve bağlantı kurulduktan sonra onaylayarak paylaşabilirsin.
      </p>
    </section>
  );
}
