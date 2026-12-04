"use client";
import { canViewParties, hasPermission } from "../lib/permissions";
import Link from "next/link";
import Image from "next/image";
import {
  CalendarDays,
  Clock3,
  Map as MapIcon,
  Network,
  Pencil,
  Plus,
  Shield,
  Users,
  Layers,
  KeyRound,
  FileText,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import {
  allianceOf,
  myGuild,
  selectedGuildIds,
  setScope,
  visibleWars,
  visiblePlayers,
  type Guild,
} from "../lib/model";
import { formatDate, formatTime, GuildEmblem, EmptyState } from "./ui";
import { OverviewStats } from "./overview-stats";

export function Dashboard() {
  const { state, run, setModal } = useWorkspace();
  const own = myGuild(state),
    alliance = allianceOf(state);
  const guildIds = selectedGuildIds(state);
  const visible = visiblePlayers(state),
    wars = visibleWars(state);
  const mainWar = wars.find((w) => w.kind === "NODE_WAR") ?? wars[0];
  const selectedTitle =
    state.scope === "alliance"
      ? alliance?.name
      : state.scope === "ally"
        ? state.guilds.find((g) => g.id !== own.id && guildIds.includes(g.id))
            ?.name
        : own.name;
  const participants =
    mainWar?.participantIds.filter((id) => visible.some((p) => p.id === id)) ??
    [];
  const assigned = new Set(
    mainWar?.parties
      .flatMap((p) => p.playerIds)
      .filter((id) => participants.includes(id)) ?? [],
  );
  const allies = state.guilds.filter(
    (g) => alliance?.guildIds.includes(g.id) && g.id !== own.id,
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            GUILD OPERASYONLARI <span>/</span> {selectedTitle}
          </div>
          <h1>
            Birlikte hazırlan.
            <br className="mobile-break" /> Aynı hedefe ilerle.
          </h1>
          <p>
            {state.scope === "ally"
              ? "Müttefik guild’in paylaşılan kadrosu ve oyuncuları. Özel etkinlikler burada görünmez."
              : "Savaş planın, oyuncuların ve ittifakın — aynı komuta merkezinde."}
          </p>
        </div>
        {hasPermission(state, "war.manage") && (
          <button
            className="button primary"
            onClick={() => setModal({ type: "war" })}
          >
            <Plus size={17} aria-hidden="true" />
            Savaş oluştur
          </button>
        )}
      </div>
      <section className="guild-overview" aria-label="Guild ve ittifak özeti">
        <GuildOverview
          guild={own}
          mine
          selected={state.scope === "mine"}
          count={state.players.filter((p) => p.guildId === own.id).length}
          onClick={() => run((s) => setScope(s, "mine"))}
        />
        {allies.map((g) => (
          <GuildOverview
            key={g.id}
            guild={g}
            selected={state.scope === "ally"}
            count={state.players.filter((p) => p.guildId === g.id).length}
            onClick={() => run((s) => setScope(s, "ally"))}
          />
        ))}
        <div className="alliance-overview">
          <span className="alliance-emblem">
            <Network size={24} aria-hidden="true" />
          </span>
          <div>
            <small>İTTİFAK ALANI</small>
            <strong>{alliance?.name || "Kendi ittifakını kur"}</strong>
            <span>
              {alliance
                ? `${alliance.guildIds.length} guild · ortak savaş, ayrı yönetim`
                : "Davet koduyla güçlerinizi birleştirin"}
            </span>
          </div>
          <button
            className="icon-button"
            aria-label="İttifak ayarlarını aç"
            onClick={() => setModal({ type: "alliance" })}
          >
            {alliance ? <Pencil size={16} /> : <Plus size={18} />}
          </button>
        </div>
      </section>
      <OverviewStats />
      {mainWar ? (
        <section className="war-hero" aria-labelledby="next-war-title">
          <Image
            className="hero-art"
            src="/wallpapers/aetherion-04.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 768px) 100vw, 1280px"
          />
          <div className="hero-scrim" />
          <div className="hero-copy">
            <div className="hero-badges">
              <span className="badge highlighted">SIRADAKİ OPERASYON</span>
              <span className="badge ghost">{mainWar.tier} · NODE WAR</span>
            </div>
            <h2 id="next-war-title">{mainWar.title}</h2>
            <div className="hero-meta">
              <span>
                <CalendarDays size={16} aria-hidden="true" />
                {formatDate(mainWar.date)}
              </span>
              <span>
                <Clock3 size={16} aria-hidden="true" />
                {formatTime(mainWar.date)} · Türkiye saati
              </span>
            </div>
            <p>
              {mainWar.notes ||
                "Hazırlıkları tamamla, kadronu aynı noktada buluştur."}
            </p>
            <div className="hero-actions">
              <Link
                className="button primary"
                href={canViewParties(state) ? `/wars/${mainWar.id}/party` : `/wars/${mainWar.id}`}
              >
                {canViewParties(state) ? "Kadroyu yönet" : "Savaşı aç"}
              </Link>
              <Link className="button hero-secondary" href="/map">
                <MapIcon size={16} aria-hidden="true" />
                Taktik haritası
              </Link>
            </div>
          </div>
          <div className="hero-status">
            <span>
              <span className="status-dot" />
              Katılım açık
            </span>
            <div>
              <strong>{participants.length}</strong>
              <span>oyuncu katılıyor</span>
            </div>
            <small>Seçili görünüm: {selectedTitle}</small>
          </div>
        </section>
      ) : (
        <EmptyState
          title="İlk savaşını planla"
          description="Yeni guild alanın hazır. Üyelerini aktar, savaşını oluştur ve kadroyu birlikte hazırlayın."
          action={
            <button
              className="button primary"
              onClick={() => setModal({ type: "war" })}
            >
              Savaş oluştur
            </button>
          }
        />
      )}
      {canViewParties(state) && <div className="operation-metrics">
        <div>
          <span className="metric-symbol">
            <Users size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>{participants.length}</strong>
            <span>Katılım bildirdi</span>
          </div>
        </div>
        <div>
          <span className="metric-symbol">
            <Shield size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>{assigned.size}</strong>
            <span>Partiye atandı</span>
          </div>
        </div>
        <div>
          <span className="metric-symbol">
            <Layers size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>{Math.max(0, participants.length - assigned.size)}</strong>
            <span>Havuzda bekliyor</span>
          </div>
        </div>
        <div>
          <span className="metric-symbol">
            <Network size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>
              {mainWar
                ? `${new Set(mainWar.parties.flatMap((p) => p.playerIds)).size}/${mainWar.capacity}`
                : "—"}
            </strong>
            <span>
              {mainWar?.allianceId ? "Ortak savaş kadrosu" : "Savaş kadrosu"}
            </span>
          </div>
        </div>
      </div>}
      <section className="world-grid">
        <article className="world-card">
          <div className="map-preview">
            <Image
              src="/map/edania/L16/6_3.webp"
              fill
              sizes="(max-width: 768px) 100vw, 720px"
              alt="Önceki sürümden kullanılan Edania harita karosu"
            />
            <span className="map-caption">EDANIA · BLACK DESERT</span>
          </div>
          <div className="world-card-body">
            <div>
              <div className="eyebrow">SAHAYA HÂKİM OL</div>
              <h2>Plan, haritada başlar.</h2>
              <p>Mevcut Edania haritasını aç, toplanma noktalarını belirle.</p>
            </div>
            <Link href="/map" className="button">
              <MapIcon size={16} aria-hidden="true" />
              Haritayı aç
            </Link>
          </div>
        </article>
        <article className="character-feature">
          <div className="character-feature-visual" aria-hidden="true">
            <Image
              src="/portrait/agent.png"
              fill
              sizes="(max-width: 768px) 100vw, 420px"
              alt=""
              className="character-feature-art"
            />
          </div>
          <div className="character-feature-shade" />
          <div>
            <div className="eyebrow">KARAKTERLER</div>
            <h2>Her rolün bir yeri var.</h2>
            <p>
              Ana ve alternatif karakterler,
              <br />
              spec seçimleri ve ekipman değerleri.
            </p>
            <Link href="/members" className="button">
              <Users size={16} aria-hidden="true" />
              Karakterleri incele
            </Link>
          </div>
        </article>
      </section>
      <section className="legacy-links" aria-label="Diğer özellikler">
        <Link href="/analytics">
          <FileText size={18} aria-hidden="true" />
          <span>Performans & katılım</span>
        </Link>
        <Link href="/profile">
          <Layers size={18} aria-hidden="true" />
          <span>Karakterim ve alternatifler</span>
        </Link>
        <Link href="/announcements">
          <Users size={18} aria-hidden="true" />
          <span>Guild duyuruları</span>
        </Link>
        <Link href="/integrations">
          <Sparkles size={18} aria-hidden="true" />
          <span>Discord bağlantısı</span>
        </Link>
        <Link href="/settings">
          <KeyRound size={18} aria-hidden="true" />
          <span>Guild taşıma & ayarlar</span>
        </Link>
      </section>
    </>
  );
}
function GuildOverview({
  guild,
  mine = false,
  count,
  onClick,
  selected,
}: {
  guild: Guild;
  mine?: boolean;
  count: number;
  onClick: () => void;
  selected: boolean;
}) {
  return (
    <button
      className={`guild-overview-card${selected ? " selected" : ""}`}
      onClick={onClick}
      aria-pressed={selected}
    >
      <GuildEmblem tag={guild.tag} color={guild.color} />
      <span>
        <small>{mine ? "BENİM GUILD’İM" : "MÜTTEFİK GUILD"}</small>
        <strong>
          {guild.name}
          <span className="guild-tag">{guild.tag}</span>
        </strong>
        <span>
          {guild.region} · {count} üye
          {mine ? " · Yönetici" : " · Paylaşılan görünüm"}
        </span>
      </span>
      <ChevronRight size={17} aria-hidden="true" />
    </button>
  );
}
