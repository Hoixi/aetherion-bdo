"use client";
import { useState, type ReactNode } from "react";
import { Users, Shield, Download, ChartNoAxesCombined } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { PlayerName, EmptyState, formatMetric, downloadJson } from "./ui";
import { performancePlayers as visiblePlayers } from "../lib/reports";
export { MembersDirectory as MembersPage } from "./members-directory";
export function AnalyticsPage() {
  const { state, live } = useWorkspace();
  const [sort, setSort] = useState("form");
  const players = visiblePlayers(state);
  const sorted = [...players].sort((a, b) => {
    if (sort === "attendance")
      return (b.attendance ?? -1) - (a.attendance ?? -1);
    if (sort === "kills") return (b.kills ?? -1) - (a.kills ?? -1);
    return (b.form ?? -1) - (a.form ?? -1);
  });
  const reported = players.filter((p) => p.form !== null);
  const avg = (key: "kills" | "deaths" | "attendance") => {
    const p = players.filter((p) => p[key] !== null);
    return p.length ? p.reduce((n, p) => n + p[key]!, 0) / p.length : null;
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PERFORMANS & GELİŞİM</div>
          <h1>Bir sonraki savaşı güçlendir.</h1>
          <p>
            {live
              ? "Son 5 raporlu savaşın guild ve ittifak performansı."
              : "Örnek raporlarla son 5 savaş performansı."}
          </p>
        </div>
        <button
          className="button"
          onClick={() =>
            downloadJson(
              {
                players: sorted.map((p) => ({
                  name: p.name,
                  form: p.form,
                  kills: p.kills,
                  deaths: p.deaths,
                  damage: p.damage,
                  attendance: p.attendance,
                })),
              },
              "nodebase-performans.json",
            )
          }
        >
          <Download size={17} aria-hidden="true" />
          Raporu indir
        </button>
      </div>
      <div className="stats-grid">
        <Stat
          label="Raporu bulunan oyuncu"
          value={String(reported.length)}
          icon={<Users size={20} />}
        />
        <Stat
          label="Ortalama kill"
          value={avg("kills") === null ? "—" : formatMetric(avg("kills"))}
          icon={<ChartNoAxesCombined size={20} />}
        />
        <Stat
          label="Ortalama death"
          value={avg("deaths") === null ? "—" : formatMetric(avg("deaths"))}
          icon={<ChartNoAxesCombined size={20} />}
        />
        <Stat
          label="Katılım güvenilirliği"
          value={
            avg("attendance") === null
              ? "—"
              : `%${Math.round(avg("attendance")!)}`
          }
          icon={<Shield size={20} />}
        />
      </div>
      <div className="section-heading section-block">
        <div>
          <h2>Oyuncu formu</h2>
          <p>
            Form = %60 K/(K+Ö) + %40 katılım. Raporu olmayan oyuncular için puan
            üretilmez.
          </p>
        </div>
        <label className="sort-label">
          Sırala
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Performans sıralaması"
          >
            <option value="form">Form puanı</option>
            <option value="attendance">Katılım</option>
            <option value="kills">Kill</option>
          </select>
        </label>
      </div>
      {!sorted.length ? (
        <EmptyState
          title="Henüz performans verisi yok"
          description="Guild’ine oyuncu ekleyerek başla. Hasar raporları ekranından savaş sonuçlarını aktarabilirsin."
        />
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Oyuncu</th>
                <th>Form</th>
                <th>Kill / death</th>
                <th>Hasar</th>
                <th>Katılım</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id}>
                  <td>
                    <PlayerName player={p} />
                  </td>
                  <td>
                    <div className="form-score">
                      <span className="score-track">
                        <span style={{ width: `${p.form ?? 0}%` }} />
                      </span>
                      <strong>{p.form ?? "—"}</strong>
                    </div>
                  </td>
                  <td>{p.kills === null ? "—" : `${p.kills} / ${p.deaths}`}</td>
                  <td>{formatMetric(p.damage)}</td>
                  <td>
                    {p.attendance === null ? "Rapor yok" : `%${p.attendance}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="field-hint section-block">
        {live
          ? "Sayılar kayıtlı son 5 savaş raporundan hesaplanır. Henüz raporu olmayan oyuncular için puan üretilmez."
          : "Görüntülenen veriler demo örnekleridir. Yeni aktarılan üyeler rapor eklenene kadar puan almaz."}
      </p>
    </>
  );
}
function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: ReactNode;
}) {
  return (
    <article className="stat-card">
      <span className="stat-icon" aria-hidden="true">
        {icon}
      </span>
      <small>{label}</small>
      <strong>{value}</strong>
    </article>
  );
}
