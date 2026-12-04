"use client";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Crown,
  Search,
  Flame,
  Users,
  Castle,
  Download,
  Send,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { ranking } from "../lib/reports";
import { getClassByID, getPortraitUrl } from "../lib/classes";
import { playerHref } from "../lib/player-views";
import { formatMetric, PlayerName, EmptyState, downloadJson } from "./ui";
export function RankingsPage() {
  const { state, live } = useWorkspace();
  const [query, setQuery] = useState(""),
    [spec, setSpec] = useState("all");
  const { rows, wars } = useMemo(() => ranking(state), [state]);
  const filtered = rows.filter(
    (r) =>
      (spec === "all" || r.player.spec === spec) &&
      `${r.player.name} ${getClassByID(r.player.classId)?.name}`
        .toLocaleLowerCase("tr")
        .includes(query.toLocaleLowerCase("tr")),
  );
  const top = rows.slice(0, 3);
  const display = [top[1], top[0], top[2]].filter(Boolean);
  const total = rows.reduce((n, r) => n + r.damage, 0);
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SON 5 SAVAŞ · HASAR SIRALAMASI</div>
          <h1>Sahanın öne çıkanları.</h1>
          <p>
            {wars.length} raporlu savaş · toplam hasara göre sıralama
            {!live ? " · örnek veriler" : ""}
          </p>
        </div>
        <div className="button-row">
          <button
            className="button"
            onClick={() =>
              downloadJson(
                {
                  wars: wars.map((w) => ({
                    id: w.id,
                    title: w.title,
                    date: w.date,
                  })),
                  ranking: rows,
                },
                "nodebase-son-5-savas.json",
              )
            }
          >
            <Download size={16} />
            Veriyi indir
          </button>
          <Link className="button primary" href="/share?kind=ranking">
            <Send size={16} />
            Paylaşım görseli
          </Link>
        </div>
      </div>
      {!rows.length ? (
        <EmptyState
          title="Sıralama için savaş raporu gerekli"
          description="Tamamlanmış bir savaşa rapor aktarıldığında en son 5 raporlu savaşın hasarı burada toplanır."
          action={
            <Link href="/reports" className="button primary">
              Hasar raporları
            </Link>
          }
        />
      ) : (
        <>
          <section className="podium" aria-label="İlk üç oyuncu">
            {display.map((r) => {
              const rank = rows.indexOf(r) + 1;
              const g = state.guilds.find((g) => g.id === r.player.guildId);
              return (
                <article
                  className={`podium-card podium-rank-${rank}`}
                  key={r.player.id}
                >
                  <Image
                    src={getPortraitUrl(r.player.classId, r.player.spec)}
                    alt={`${getClassByID(r.player.classId)?.name} karakter görseli`}
                    fill
                    priority={rank === 1}
                    sizes="(max-width: 700px) 100vw, 33vw"
                  />
                  <div className="podium-scrim" />
                  <span className="podium-number">{rank}</span>
                  {rank === 1 && (
                    <span className="podium-crown">
                      <Crown size={20} />
                      <span className="sr-only">Birinci</span>
                    </span>
                  )}
                  <div className="podium-content">
                    <span className="badge ghost">
                      {g?.tag} ·{" "}
                      {r.player.spec === "succession" ? "SUCC" : "AWAK"}
                    </span>
                    <h2>
                      <Link href={playerHref(r.player.id)}>
                        {r.player.name}
                      </Link>
                    </h2>
                    <p>{getClassByID(r.player.classId)?.name}</p>
                    <strong>
                      {formatMetric(r.damage)}
                      <small> HASAR</small>
                    </strong>
                    <div className="podium-meta">
                      <span>{r.reports} savaş</span>
                      <span>
                        {r.kills}/{r.deaths} K/Ö
                      </span>
                      <span>GS {r.player.ap + r.player.dp}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
          <section className="ranking-summary">
            {[
              {
                label: "ZİRVE",
                value: formatMetric(rows[0].damage),
                detail: rows[0].player.name,
                Icon: Crown,
              },
              {
                label: "TOPLAM HASAR",
                value: formatMetric(total),
                detail: `${wars.length} raporlu savaş`,
                Icon: Flame,
              },
              {
                label: "KALE HASARI",
                value: formatMetric(
                  rows.reduce((n, r) => n + r.castleDamage, 0),
                ),
                detail: "Aynı savaş dönemi",
                Icon: Castle,
              },
              {
                label: "KAPSAM",
                value: `${rows.length} oyuncu`,
                detail: "Raporu bulunan üyeler",
                Icon: Users,
              },
            ].map(({ label, value, detail, Icon }) => (
              <article key={label}>
                <small>
                  <Icon size={14} />
                  {label}
                </small>
                <strong>{value}</strong>
                <p>{detail}</p>
              </article>
            ))}
          </section>
          <div className="filter-bar">
            <label className="search-field">
              <Search size={17} />
              <input
                aria-label="Oyuncu veya sınıf ara"
                placeholder="Oyuncu veya sınıf ara"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="sort-label">
              Spec
              <select value={spec} onChange={(e) => setSpec(e.target.value)}>
                <option value="all">Tüm specler</option>
                <option value="awakening">Awakening</option>
                <option value="succession">Succession</option>
              </select>
            </label>
          </div>
          <div className="data-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>OYUNCU</th>
                  <th>TOPLAM HASAR</th>
                  <th>KALE HASARI</th>
                  <th>K / Ö</th>
                  <th>KATILIM</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.player.id}>
                    <td>{rows.indexOf(r) + 1}</td>
                    <td>
                      <Link href={playerHref(r.player.id)}>
                        <PlayerName player={r.player} />
                      </Link>
                    </td>
                    <td className="damage-table-cell">
                      <span className="damage-bar">
                        <i
                          style={{
                            width: `${(r.damage / (rows[0].damage || 1)) * 100}%`,
                          }}
                        />
                      </span>
                      <strong>{formatMetric(r.damage)}</strong>
                    </td>
                    <td>{formatMetric(r.castleDamage)}</td>
                    <td>
                      {r.kills}/{r.deaths}
                    </td>
                    <td>
                      {r.attendance}/{wars.length}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && (
              <p className="inline-empty">Aramana uygun oyuncu bulunamadı.</p>
            )}
          </div>
          <p className="field-hint section-block">
            Dönem:{" "}
            {wars
              .map((w) =>
                new Date(w.date).toLocaleDateString("tr-TR", {
                  timeZone: "Europe/Istanbul",
                }),
              )
              .join(" · ")}
            . Henüz gerçekleşmemiş savaşlar sıralamaya katılmaz.
          </p>
        </>
      )}
    </>
  );
}
