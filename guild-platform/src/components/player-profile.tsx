"use client";
import Link from "next/link";
import {
  ArrowLeft,
  Pencil,
  Swords,
  Flame,
  Castle,
  Skull,
  Trophy,
  Zap,
  Shield,
  ChevronRight,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { selfPlayerId } from "../lib/model";
import { playerProfile, playerRole, memberRoleInfo } from "../lib/player-views";
import { getClassByID } from "../lib/classes";
import { CharacterBackdrop, CharacterPortrait } from "./character-art";
import { EmptyState, formatDate, formatMetric } from "./ui";
export function PlayerProfile({ playerId }: { playerId?: string }) {
  const { state, live } = useWorkspace();
  const id = playerId ?? selfPlayerId(state);
  const profile = playerProfile(state, id);
  if (!profile)
    return (
      <EmptyState
        title={playerId ? "Bu profil görünür değil" : "Karakterini ekle"}
        description={
          playerId
            ? "Üye olduğun guild ve ittifakın dışındaki profiller açılamaz."
            : "Ana karakterini ve ekipman değerlerini kaydederek başlayabilirsin."
        }
        action={
          <Link
            className="button primary"
            href={playerId ? "/members" : "/profile/edit"}
          >
            {playerId ? "Üyelere dön" : "Karakter ekle"}
          </Link>
        }
      />
    );
  const { player: p, wars, reports, total, best, classes } = profile;
  const own = id === selfPlayerId(state) && p.guildId === state.activeGuildId;
  const guild = state.guilds.find((g) => g.id === p.guildId);
  const kills = total("kills"),
    deaths = total("deaths");
  const maxClass = Math.max(1, ...classes.map((c) => c[1]));
  const bestWar = wars.find((w) => w.id === best?.warId);
  const reportValue = (key: "damage" | "castleDamage") =>
    reports.length ? formatMetric(total(key)) : "—";
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OYUNCU PROFİLİ</div>
          <h1>{own ? "Karakterim" : p.name}</h1>
          <p>
            {getClassByID(p.classId)?.name} · {wars.length} görünür katılım
            kaydı{!live ? " · örnek veriler" : ""}
          </p>
        </div>
        {own ? (
          <Link className="button" href="/profile/edit">
            <Pencil size={16} />
            Düzenle
          </Link>
        ) : (
          <Link className="button" href="/members">
            <ArrowLeft size={16} />
            Üyelere dön
          </Link>
        )}
      </div>
      <section
        className="player-profile-hero"
        aria-label={`${p.name} karakter özeti`}
      >
        <CharacterBackdrop classId={p.classId} spec={p.spec} priority wide />
        <div className="profile-hero-identity">
          <CharacterPortrait classId={p.classId} spec={p.spec} />
          <div>
            <div className="member-name-row">
              <h2>{p.name}</h2>
              <span className="member-guild-tag">{guild?.tag}</span>
            </div>
            <p>
              {getClassByID(p.classId)?.name} ·{" "}
              {p.spec === "succession" ? "Succession" : "Awakening"} ·{" "}
              {guild?.name}
            </p>
            <span className={`member-role role-${playerRole(state, p)}`} style={{borderColor:memberRoleInfo(state,p).color+'88'}}><i aria-hidden="true" style={{backgroundColor:memberRoleInfo(state,p).color}}/>
              {memberRoleInfo(state, p).name}
            </span>
          </div>
        </div>
        <div className="profile-hero-gear">
          {[
            ["AP", p.ap],
            ["DP", p.dp],
            ["GS", p.ap + p.dp],
          ].map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </section>
      <section
        className="profile-stat-grid"
        aria-label="Oyuncu savaş istatistikleri"
      >
        {[
          {
            label: "RAPORLU SAVAŞ",
            value: reports.length ? String(reports.length) : "—",
            note: `${wars.length} katılım kaydı`,
            Icon: Swords,
          },
          {
            label: "TOPLAM HASAR",
            value: reportValue("damage"),
            note: reports.length
              ? `Maç başı ${formatMetric(total("damage") / reports.length)}`
              : "Rapor yok",
            Icon: Flame,
          },
          {
            label: "KALE HASARI",
            value: reportValue("castleDamage"),
            note: "Görünür savaş raporları",
            Icon: Castle,
          },
          {
            label: "K / Ö",
            value: reports.length ? `${kills}/${deaths}` : "—",
            note: reports.length
              ? `Oran ${deaths ? (kills / deaths).toLocaleString("tr-TR", { maximumFractionDigits: 2 }) : kills ? "∞" : "—"}`
              : "Rapor yok",
            Icon: Skull,
          },
          {
            label: "EN İYİ SAVAŞ",
            value: best ? formatMetric(best.damage) : "—",
            note: bestWar?.title ?? "Rapor yok",
            Icon: Trophy,
          },
        ].map(({ label, value, note, Icon }) => (
          <article key={label}>
            <small>
              <Icon size={15} aria-hidden="true" />
              {label}
            </small>
            <strong>{value}</strong>
            <p>{note}</p>
          </article>
        ))}
      </section>
      <div className="profile-history-layout">
        <section className="profile-history-panel">
          <header>
            <h2>
              <Swords size={17} aria-hidden="true" />
              Savaş dökümü
            </h2>
            <span className="badge">{reports.length} savaş</span>
          </header>
          {reports.length ? (
            <div className="player-battle-list">
              {reports.map((r) => {
                const war = wars.find((w) => w.id === r.warId)!;
                const char = r.classId ?? war.characters[id]?.classId;
                return (
                  <Link
                    href={`/reports?war=${encodeURIComponent(war.id)}&player=${encodeURIComponent(id)}`}
                    className="player-battle-row"
                    key={r.warId}
                  >
                    <div className="battle-title">
                      <strong>{war.title}</strong>
                      <small>
                        {formatDate(war.date)}
                        {char ? ` · ${getClassByID(char)?.name ?? char}` : ""}
                      </small>
                    </div>
                    <div className="battle-damage">
                      <strong>{formatMetric(r.damage)}</strong>
                      <span>
                        <i
                          style={{
                            width: `${best?.damage ? (r.damage / best.damage) * 100 : 0}%`,
                          }}
                        />
                      </span>
                    </div>
                    <div className="battle-kd">
                      <strong>
                        {r.kills}/{r.deaths}
                      </strong>
                      <small>K/Ö</small>
                    </div>
                    <div className="battle-castle">
                      <strong>{formatMetric(r.castleDamage)}</strong>
                      <small>Kale</small>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="profile-panel-empty">
              Bu oyuncunun erişebildiğin savaşlarda raporu bulunmuyor.
            </p>
          )}
        </section>
        <aside className="profile-history-side">
          <section className="profile-history-panel">
            <header>
              <h2>
                <Zap size={17} aria-hidden="true" />
                Savaşta oynadıkları
              </h2>
            </header>
            {classes.length ? (
              <div className="played-class-list">
                {classes.map(([classId, count]) => (
                  <div key={classId}>
                    <div>
                      <span>{getClassByID(classId)?.name ?? classId}</span>
                      <small>{count}</small>
                    </div>
                    <span className="played-class-track">
                      <i style={{ width: `${(count / maxClass) * 100}%` }} />
                    </span>
                  </div>
                ))}
                {!profile.hasClassSnapshots && (
                  <p className="field-hint">
                    Karakter seçimi kaydı olmayan eski raporlarda ana sınıf
                    gösterilir.
                  </p>
                )}
              </div>
            ) : (
              <p className="profile-panel-empty">
                Sınıf dağılımı için savaş raporu gerekli.
              </p>
            )}
          </section>
          <section className="profile-history-panel">
            <header>
              <h2>
                <Shield size={17} aria-hidden="true" />
                Katılım geçmişi
              </h2>
              <span className="badge">{wars.length} kayıt</span>
            </header>
            <div className="participation-history">
              {wars.slice(0, 20).map((w) => (
                <Link href={`/wars/${w.id}`} key={w.id}>
                  <div>
                    <strong>{w.title}</strong>
                    <small>
                      {formatDate(w.date)}
                      {Date.parse(w.date) > Date.now() ? " · Planlandı" : ""}
                    </small>
                  </div>
                  <ChevronRight size={15} aria-hidden="true" />
                </Link>
              ))}
              {!wars.length && (
                <p className="profile-panel-empty">Henüz katılım kaydı yok.</p>
              )}
            </div>
          </section>
          {p.alternatives.length > 0 && (
            <section className="profile-history-panel">
              <header>
                <h2>Kayıtlı alternatifler</h2>
                <span className="badge">{p.alternatives.length}</span>
              </header>
              <div className="profile-alternatives">
                {p.alternatives.map((c, i) => (
                  <div key={`${c.classId}:${c.spec}:${i}`}>
                    <CharacterPortrait classId={c.classId} spec={c.spec} />
                    <div>
                      <strong>
                        {getClassByID(c.classId)?.name ?? c.classId}
                      </strong>
                      <small>
                        {c.spec === "succession" ? "Succession" : "Awakening"}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
