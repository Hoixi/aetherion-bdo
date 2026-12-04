"use client";
import { hasPermission, canViewParties } from "../lib/permissions";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Upload,
  Download,
  Swords,
  Skull,
  Flame,
  Shield,
  LockKeyhole,
  Castle,
  HeartPulse,
  HandHeart,
  Clock3,
  Zap,
  Trophy,
  Crown,
  ChevronRight,
  ArrowDownUp,
  ArrowLeft,
  Layers,
  type LucideIcon,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import {
  visibleWars,
  selectedGuildIds,
  accessibleGuildIds,
} from "../lib/model";
import { importReports, type CombatReport } from "../lib/reports";
import { reportPlayers, playerHref } from "../lib/player-views";
import { getClassByID } from "../lib/classes";
import { CharacterBackdrop, CharacterPortrait } from "./character-art";
import { characterBanner } from "../lib/class-banners";
import { ClassIcon, EmptyState, formatDate, downloadJson } from "./ui";
const full = (value: number | null | undefined) =>
  value == null ? "—" : value.toLocaleString("tr-TR");
const duration = (seconds: number | null | undefined) =>
  seconds == null
    ? "—"
    : seconds >= 3600
      ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
      : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
type SortKey = "damage" | "kills" | "castleDamage" | "healingSelf";
function Metric({
  label,
  value,
  icon: Icon,
  tone = "",
  time = false,
}: {
  label: string;
  value: number | null | undefined;
  icon: LucideIcon;
  tone?: string;
  time?: boolean;
}) {
  return (
    <div className={`report-metric ${tone}`}>
      <dt>
        <Icon size={13} aria-hidden={true} />
        {label}
      </dt>
      <dd aria-label={value == null ? "Raporlanmadı" : undefined}>
        {time ? duration(value) : full(value)}
      </dd>
    </div>
  );
}
function ReportNumbers({ report: r }: { report: CombatReport }) {
  return (
    <>
      <dl className="report-metrics">
        <Metric label="Kill" value={r.kills} icon={Swords} />
        <Metric label="Ölüm" value={r.deaths} icon={Skull} />
        <Metric
          label="Ver. hasar"
          value={r.damage}
          icon={Flame}
          tone="stat-gold"
        />
        <Metric
          label="Al. hasar"
          value={r.damageTaken}
          icon={Shield}
          tone="stat-red"
        />
        <Metric label="CC" value={r.cc} icon={LockKeyhole} />
        <Metric
          label="Kale"
          value={r.castleDamage}
          icon={Castle}
          tone="stat-orange"
        />
      </dl>
      <dl className="report-metrics report-metrics-secondary">
        <Metric
          label="HP yenile"
          value={r.healingSelf}
          icon={HeartPulse}
          tone="stat-green"
        />
        <Metric
          label="Mütt. HP"
          value={r.healingAllies}
          icon={HandHeart}
          tone="stat-green"
        />
        <Metric label="Hayatta" value={r.aliveSeconds} icon={Clock3} time />
        <Metric label="Tuzak" value={r.traps} icon={Zap} />
        <Metric label="Seri" value={r.killStreak} icon={Flame} />
      </dl>
    </>
  );
}
export function ReportsBoard() {
  const { state, run, live } = useWorkspace();
  const params = useSearchParams();
  const wars = visibleWars(state).sort(
    (a, b) => Date.parse(b.date) - Date.parse(a.date),
  );
  const preferred =
    wars.find((w) => w.id === params.get("war")) ??
    wars.find((w) => (state.reports ?? []).some((r) => r.warId === w.id)) ??
    wars[0];
  const [mode, setMode] = useState<"recent" | "war">(params.get("war") ? "war" : "recent");
  const [warId, setWarId] = useState(preferred?.id ?? "");
  const requestedWar = params.get("war");
  const fromWar = !!requestedWar;
  useEffect(() => {
    if (requestedWar) {
      setWarId(requestedWar);
      setMode("war");
    } else {
      setMode("recent");
    }
  }, [requestedWar]);
  const war = wars.find((w) => w.id === warId) ?? preferred;
  const [query, setQuery] = useState(
      state.players.find((p) => p.id === params.get("player"))?.name ?? "",
    ),
    [guildId, setGuildId] = useState("all"),
    [sort, setSort] = useState<SortKey>("damage");
  const [csv, setCsv] = useState(
      "playerId,damage,castleDamage,kills,deaths,attended\n",
    ),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const linkedPlayer = state.players.find(
    (p) =>
      p.id === params.get("player") &&
      accessibleGuildIds(state).includes(p.guildId),
  );
  const selected = linkedPlayer
    ? accessibleGuildIds(state)
    : selectedGuildIds(state);
  const recentWars = wars.filter((w) => Date.parse(w.date) <= Date.now() && (state.reports ?? []).some((r) => r.warId === w.id)).slice(0, 5);
  const reportWars = mode === "recent" ? recentWars : war ? [war] : [];
  const records = reportWars.flatMap((w) => reportPlayers(state, w.id)).filter((r) => selected.includes(r.player.guildId));
  const source = mode === "war" ? records : [...records.reduce((groups, row) => {
    const previous = groups.get(row.player.id);
    if (!previous) groups.set(row.player.id, { ...row, report: { ...row.report } });
    else {
      for (const key of ["damage", "castleDamage", "kills", "deaths", "damageTaken", "cc", "healingSelf", "healingAllies", "aliveSeconds", "traps", "combatSeconds"] as const) {
        const value = row.report[key];
        if (value != null) previous.report[key] = (previous.report[key] ?? 0) + value;
      }
      if (row.report.killStreak != null) previous.report.killStreak = Math.max(previous.report.killStreak ?? 0, row.report.killStreak);
      previous.report.attended ||= row.report.attended;
    }
    return groups;
  }, new Map<string, (typeof records)[number]>()).values()];
  const guilds = state.guilds.filter((g) => selected.includes(g.id));
  const activeGuild = guilds.some((g) => g.id === guildId) ? guildId : "all";
  const filtered = source
    .filter(
      (r) =>
        (activeGuild === "all" || r.player.guildId === activeGuild) &&
        `${r.player.name} ${getClassByID(r.player.classId)?.name ?? ""}`
          .toLocaleLowerCase("tr")
          .includes(query.trim().toLocaleLowerCase("tr")),
    )
    .sort(
      (a, b) =>
        (b.report[sort] ?? -1) - (a.report[sort] ?? -1) ||
        a.player.name.localeCompare(b.player.name, "tr"),
    );
  const max = Math.max(0, ...filtered.map((r) => r.report[sort] ?? 0));
  const top = filtered.filter((row) => row.report[sort] != null).slice(0, 3);
  const topOrder = [top[1], top[0], top[2]].filter(
    (row): row is (typeof top)[number] => !!row,
  );
  const remaining = filtered.filter((row) => !top.includes(row));
  const editable =
    mode === "war" && !!war &&
    hasPermission(state, "report.manage") &&
    war.ownerGuildId === state.activeGuildId;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SAVAŞ SONRASI · HASAR RAPORU</div>
          <h1>Hasar raporları</h1>
          <p>
            {mode === "recent" ? `Son ${recentWars.length} raporlu savaşın toplamı` : war
              ? `${war.title} · ${formatDate(war.date)}`
              : "Savaş raporlarını karşılaştır, oyuncu katkılarını incele."}
            {!live ? " · örnek veriler" : ""}
          </p>
        </div>
        <div className="button-row">

          <button
            className="button"
            disabled={!source.length}
            onClick={() =>
              downloadJson(
                { scope: mode, wars: reportWars, records: source.map((r) => r.report) },
                "nodebase-hasar-raporu.json",
              )
            }
          >
            <Download size={16} />
            Raporu indir
          </button>
        </div>
      </div>
      {mode === "war" && war && (
        <nav className="report-war-context" aria-label="Seçili savaşa dön">
          <div className="report-war-context-title">
            <Swords size={18} aria-hidden="true" />
            <div><strong>{war.title}</strong><span>{formatDate(war.date)}</span></div>
          </div>
          <div className="button-row">
            <Link className="button" href={`/wars/${encodeURIComponent(war.id)}`}>
              <ArrowLeft size={16} aria-hidden="true" />Savaş detayına dön
            </Link>
            {canViewParties(state) && (
              <Link className="button" href={`/wars/${encodeURIComponent(war.id)}/party`}>
                <Layers size={16} aria-hidden="true" />Partilere dön
              </Link>
            )}
          </div>
        </nav>
      )}
      {!fromWar && <>
      <div className="report-scope-picker" role="group" aria-label="Rapor kapsamı">
        <button className={`button${mode === "recent" ? " primary" : ""}`} aria-pressed={mode === "recent"} onClick={() => { setMode("recent"); setError(""); setSuccess(""); }}>Son 5 savaş</button>
        <button className={`button${mode === "war" ? " primary" : ""}`} aria-pressed={mode === "war"} onClick={() => setMode("war")}>Savaş seç</button>
        <p>{mode === "recent" ? "Son 5 raporlu savaşta toplam oyuncu katkısı. Seri alanı en iyi seriyi gösterir." : "Bir savaş seçerek ayrıntılı sonuçları incele."}</p>
      </div>
      <div className="report-toolbar">
        {mode === "war" && <label className="field report-war-picker">
          Savaş
          <select
            aria-label="Rapor savaşı"
            value={war?.id ?? ""}
            onChange={(e) => {
              setWarId(e.target.value);
              setError("");
              setSuccess("");
            }}
          >
            {!wars.length && <option value="">Henüz savaş yok</option>}
            {wars.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title} · {formatDate(w.date)}
              </option>
            ))}
          </select>
        </label>}
        <label className="search-field">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label="Raporlarda oyuncu veya sınıf ara"
            placeholder="Oyuncu ya da sınıf ara"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="sort-label">
          <ArrowDownUp size={14} aria-hidden="true" />
          Sırala
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            <option value="damage">Verilen hasar</option>
            <option value="kills">Kill</option>
            <option value="castleDamage">Kale hasarı</option>
            <option value="healingSelf">HP yenileme</option>
          </select>
        </label>
      </div>
      <div
        className="directory-guilds report-guild-filter"
        role="group"
        aria-label="Rapor guild filtresi"
      >
        <button
          aria-pressed={activeGuild === "all"}
          className={activeGuild === "all" ? "active" : ""}
          onClick={() => setGuildId("all")}
        >
          Hepsi
        </button>
        {guilds.map((g) => (
          <button
            key={g.id}
            aria-pressed={activeGuild === g.id}
            className={activeGuild === g.id ? "active" : ""}
            onClick={() => setGuildId(g.id)}
          >
            {g.tag}
          </button>
        ))}
        <span className="report-result-count" role="status">
          {filtered.length} oyuncu
        </span>
      </div>
      {source.length > 0 && (
        <section
          className="report-guild-summaries"
          aria-label="Guild savaş ortalamaları"
        >
          {guilds
            .filter((g) => activeGuild === "all" || g.id === activeGuild)
            .map((g) => {
              const rows = source.filter((r) => r.player.guildId === g.id);
              if (!rows.length) return null;
              const avg = (key: "damage" | "kills" | "deaths") =>
                rows.reduce((sum, r) => sum + r.report[key], 0) / rows.length;
              return (
                <article key={g.id}>
                  <header>
                    <span className="member-guild-tag">{g.tag}</span>
                    <strong>{g.name}</strong>
                    <small>{rows.length} oyuncu</small>
                  </header>
                  <div>
                    {[
                      { label: "ORT. HASAR", value: Math.round(avg("damage")) },
                      {
                        label: "ORT. KILL",
                        value: Number(avg("kills").toFixed(1)),
                      },
                      {
                        label: "ORT. ÖLÜM",
                        value: Number(avg("deaths").toFixed(1)),
                      },
                    ].map((metric) => (
                      <div key={metric.label}>
                        <small>{metric.label}</small>
                        <strong>{full(metric.value)}</strong>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
        </section>
      )}
      </>}
      {!filtered.length ? (
        <EmptyState
          title={
            source.length
              ? "Aramana uygun rapor yok"
              : "Bu savaş için henüz rapor yok"
          }
          description={
            source.length
              ? "Arama veya guild filtresini değiştir."
              : "Kaydedilen oyuncu raporları burada kartlar halinde görünür. Eksik alanlar sıfır yerine boş gösterilir."
          }
        />
      ) : (
        <>
          {top.length > 0 && (
            <section
              className="podium report-podium"
              aria-label="Savaş raporunda ilk üç oyuncu"
            >
              {topOrder.map(({ player: p, report: r }) => {
                const rank = top.findIndex((row) => row.player.id === p.id) + 1;
                const guild = state.guilds.find((g) => g.id === p.guildId);
                return (
                  <div
                    className={`report-podium-item report-podium-rank-${rank}`}
                    key={p.id}
                  >
                    <article className={`podium-card podium-rank-${rank}`}>
                      <Image
                        src={characterBanner(p.classId, p.spec, true) || "/wallpapers/aetherion-03.webp"}
                        unoptimized
                        alt={`${getClassByID(p.classId)?.name ?? p.classId} karakteri`}
                        fill
                        priority={rank === 1}
                        sizes="(max-width:700px) 100vw, 33vw"
                      />
                      <div className="podium-scrim" />
                      <span className="podium-number">{rank}</span>
                      {rank === 1 && (
                        <span className="podium-crown">
                          <Crown size={20} aria-label="Birinci" />
                        </span>
                      )}
                      <div className="podium-content">
                        <span className="badge ghost">
                          {guild?.tag} ·{" "}
                          {p.spec === "succession" ? "SUCC" : "AWAK"}
                        </span>
                        <h2>
                          <Link href={playerHref(p.id)}>{p.name}</Link>
                        </h2>
                        <p>{getClassByID(p.classId)?.name}</p>
                        <strong>
                          {full(r[sort])}
                          <small>
                            {" "}
                            {
                              (
                                {
                                  damage: "HASAR",
                                  kills: "KILL",
                                  castleDamage: "KALE",
                                  healingSelf: "HP",
                                } as const
                              )[sort]
                            }
                          </small>
                        </strong>
                        <div className="podium-meta">
                          <span>
                            {r.kills}/{r.deaths} K/Ö
                          </span>
                          <span>
                            Kale{" "}
                            {r.castleDamage.toLocaleString("tr-TR", {
                              notation: "compact",
                              maximumFractionDigits: 1,
                            })}
                          </span>
                        </div>
                      </div>
                    </article>
                    <details className="report-podium-details">
                      <summary>Tüm istatistikler</summary>
                      <ReportNumbers report={r} />
                      <Link
                        className="report-war-link"
                        href={`/wars/${r.warId}`}
                      >
                        <Trophy size={14} />
                        Savaş detayına git
                        <ChevronRight size={15} />
                      </Link>
                    </details>
                  </div>
                );
              })}
            </section>
          )}
          <div className="damage-report-grid">
            {remaining.map(({ player: p, report: r }) => {
              const i = filtered.findIndex((row) => row.player.id === p.id);
              const guild = state.guilds.find((g) => g.id === p.guildId);
              const progress = max > 0 ? ((r[sort] ?? 0) / max) * 100 : 0;
              return (
                <article
                  className={`damage-report-card ${i < 3 ? "report-medal-" + (i + 1) : ""}`}
                  key={p.id}
                >
                  <header className="damage-report-header">
                    <CharacterBackdrop classId={p.classId} spec={p.spec} />
                    <span className="report-position">{i + 1}</span>
                    <CharacterPortrait classId={p.classId} spec={p.spec} />
                    <div>
                      <div className="member-name-row">
                        <Link href={playerHref(p.id)} title={p.name}>
                          {p.name}
                        </Link>
                        <span className="member-guild-tag">{guild?.tag}</span>
                      </div>
                      <div className="report-class-line">
                        <ClassIcon classId={p.classId} />
                        <span>
                          {getClassByID(p.classId)?.name ??
                            "Sınıf belirtilmedi"}
                        </span>
                        <span className="spec-chip">
                          {p.spec === "succession" ? "SUC" : "AWK"}
                        </span>
                      </div>
                      <p>{war?.title}</p>
                    </div>
                  </header>
                  <div className="report-main-score">
                    <div>
                      <span>
                        {
                          (
                            {
                              damage: "HASAR",
                              kills: "KILL",
                              castleDamage: "KALE HASARI",
                              healingSelf: "HP YENİLEME",
                            } as const
                          )[sort]
                        }
                      </span>
                      <strong>{full(r[sort])}</strong>
                    </div>
                    <div
                      className="report-score-track"
                      role={r[sort] == null ? undefined : "meter"}
                      aria-hidden={r[sort] == null ? true : undefined}
                      aria-label={`${p.name} ${sort === "damage" ? "hasarı" : "seçili istatistiği"}`}
                      aria-valuenow={r[sort] ?? 0}
                      aria-valuemin={0}
                      aria-valuemax={max || 1}
                    >
                      <i style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                  <ReportNumbers report={r} />
                  <Link href={`/wars/${r.warId}`} className="report-war-link">
                    <Trophy size={14} aria-hidden="true" />
                    Savaş detayına git
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                </article>
              );
            })}
          </div>
        </>
      )}
      {editable && (
        <details className="report-import-panel">
          <summary>
            <Upload size={16} aria-hidden="true" />
            CSV raporu aktar / güncelle
          </summary>
          <div className="report-import-grid">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const result = await run(
                  (s) => importReports(s, war!.id, csv),
                  "Hasar raporu kaydedildi.",
                );
                setError(result.ok ? "" : result.error);
                setSuccess(
                  result.ok
                    ? "Rapor kaydedildi; kartlar ve sıralama güncellendi."
                    : "",
                );
              }}
            >
              <label className="field">
                Rapor verisi
                <textarea
                  aria-label="Rapor CSV verisi"
                  rows={8}
                  value={csv}
                  onChange={(e) => setCsv(e.target.value)}
                  required
                />
              </label>
              <p className="field-hint">
                Zorunlu başlık:{" "}
                <code>playerId,damage,castleDamage,kills,deaths,attended</code>.
                Katılım: 0/1.
              </p>
              <p className="field-hint">
                İsteğe bağlı sütunlar:{" "}
                <code>
                  damageTaken,cc,healingSelf,healingAllies,aliveSeconds,traps,killStreak
                </code>
                . Hayatta kalma süresi saniye cinsindedir. Boş sütunlar
                bilinmeyen değer olarak saklanır.
              </p>
              {error && (
                <p className="field-error" role="alert">
                  {error}
                </p>
              )}
              {success && (
                <p className="import-success" role="status">
                  {success}
                </p>
              )}
              <button className="button primary section-block">
                <Upload size={16} />
                Doğrula ve aktar
              </button>
            </form>
            <aside>
              <h3>Katılımcı ID’leri</h3>
              <p className="field-hint">
                Aktarım seçili savaşın önceki raporunu değiştirir. Hatalı bir
                satır varsa hiçbir kayıt değiştirilmez.
              </p>
              <div className="report-participant-ids">
                {war!.participantIds.map((id) => (
                  <p key={id}>
                    <code>{id}</code>
                    <span>
                      {state.players.find((p) => p.id === id)?.name ?? "Oyuncu"}
                    </span>
                  </p>
                ))}
              </div>
            </aside>
          </div>
        </details>
      )}
    </>
  );
}
