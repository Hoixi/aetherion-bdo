"use client";
import { ranking } from "../lib/reports";

import Image from "next/image";
import Link from "next/link";
import {
  Users,
  Shield,
  Trophy,
  Flame,
  Castle,
  Crown,
  CalendarCheck,
  ChevronRight,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { visiblePlayers, membership, selfPlayerId } from "../lib/model";
import { getClassByID, getPortraitUrl } from "../lib/classes";
import { formatMetric } from "./ui";
import { CharacterBackdrop } from "./character-art";
export function OverviewStats() {
  const { state, live } = useWorkspace();
  const summary = ranking(state);
  const players = visiblePlayers(state).map((p) => {
    const r = summary.rows.find((r) => r.player.id === p.id);
    return {
      ...p,
      damage: r?.damage ?? null,
      castleDamage: r?.castleDamage ?? null,
      kills: r?.kills ?? null,
      deaths: r?.deaths ?? null,
      attendance:
        r && summary.wars.length
          ? Math.round((r.attendance / summary.wars.length) * 100)
          : null,
    };
  });
  const source = state.players.find(
    (p) => p.id === selfPlayerId(state) && p.guildId === state.activeGuildId,
  );
  const ownSummary =
    state.scope === "mine" ? summary : ranking({ ...state, scope: "mine" });
  const ownReport = ownSummary.rows.find((r) => r.player.id === source?.id);
  const mine = source
    ? {
        ...source,
        damage: ownReport?.damage ?? null,
        castleDamage: ownReport?.castleDamage ?? null,
        kills: ownReport?.kills ?? null,
        deaths: ownReport?.deaths ?? null,
        attendance:
          ownReport && ownSummary.wars.length
            ? Math.round((ownReport.attendance / ownSummary.wars.length) * 100)
            : null,
      }
    : undefined;
  const ranked = players
    .filter((p) => p.damage !== null)
    .toSorted((a, b) => (b.damage ?? 0) - (a.damage ?? 0));
  const total = (key: "damage" | "castleDamage" | "kills" | "deaths") => {
    const values = players
      .map((p) => p[key])
      .filter((v): v is number => typeof v === "number");
    return values.length ? values.reduce((a, b) => a + b, 0) : null;
  };
  const wars = summary.wars.filter((w) => w.result);
  const wins = wars.length
    ? wars.filter((w) => w.result === "win").length
    : null;
  const losses = wars.length
    ? wars.filter((w) => w.result === "loss").length
    : null;
  const avg = players.length
    ? Math.round(
        players.reduce((sum, p) => sum + p.ap + p.dp, 0) / players.length,
      )
    : null;
  const kd =
    total("kills") === null
      ? "—"
      : `${total("kills")}/${total("deaths") ?? "—"}`;
  const c = mine ? getClassByID(mine.classId) : null;
  const portrait = mine ? getPortraitUrl(mine.classId, mine.spec) : null;
  return (
    <section
      className="overview-stats"
      aria-label="Kişisel ve guild istatistikleri"
    >
      <div className="section-heading">
        <div>
          <h2>Genel bakış</h2>
          <p>
            {live
              ? "Seçili guild/ittifakın kayıtlı performans verileri"
              : "Örnek performans verileri · seçili guild/ittifak görünümü"}
          </p>
        </div>
        <Link href="/reports" className="text-link">
          İstatistikler
          <ChevronRight size={15} />
        </Link>
      </div>
      <div className="personal-summary">
        {mine && (
          <CharacterBackdrop
            classId={mine.classId}
            spec={mine.spec}
            priority
            wide
          />
        )}
        <div className="personal-identity">
          {portrait ? (
            <Image
              src={portrait}
              alt={`${c?.name ?? "Oyuncu"} karakteri`}
              width={76}
              height={88}
              sizes="76px"
            />
          ) : (
            <span className="profile-placeholder">
              <Shield size={30} />
            </span>
          )}
          <div>
            <h3>{mine?.name ?? "Karakterini ekle"}</h3>
            <p>
              {c?.name ?? "Ana ve alternatif karakterlerin"}
              {mine
                ? ` · ${mine.spec === "succession" ? "Succession" : "Awakening"}`
                : ""}
            </p>
            <span className="badge highlighted">
              {membership(state)?.role === "owner"
                ? "GUILD SAHİBİ"
                : "GUILD ÜYESİ"}
            </span>
          </div>
        </div>
        <div className="gear-summary">
          {[
            ["AP", mine?.ap],
            ["DP", mine?.dp],
            ["GS", mine ? mine.ap + mine.dp : null],
            [
              "SIRA",
              mine && ranked.some((p) => p.id === mine.id)
                ? `${ranked.findIndex((p) => p.id === mine.id) + 1}/${ranked.length}`
                : null,
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{value ?? "—"}</strong>
            </div>
          ))}
        </div>
        <div className="personal-metrics">
          {[
            {
              label: "HASAR",
              value: mine?.damage == null ? "—" : formatMetric(mine.damage),
              Icon: Flame,
            },
            {
              label: "KALE HASARI",
              value:
                mine?.castleDamage == null
                  ? "—"
                  : formatMetric(mine.castleDamage),
              Icon: Castle,
            },
            {
              label: "K / Ö",
              value:
                mine?.kills == null
                  ? "—"
                  : `${mine.kills}/${mine.deaths ?? "—"}`,
              Icon: Crown,
            },
            {
              label: "KATILIM",
              value: mine?.attendance == null ? "—" : `%${mine.attendance}`,
              Icon: CalendarCheck,
            },
          ].map(({ label, value, Icon }) => (
            <div key={label}>
              <small>
                <Icon size={12} />
                {label}
              </small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <Link className="text-link personal-detail" href="/profile">
          Detay
          <ChevronRight size={15} />
        </Link>
      </div>
      <div className="guild-stat-grid">
        {[
          {
            label: "ÜYE",
            value: players.length,
            note: "Seçili görünüm",
            Icon: Users,
          },
          {
            label: "ORTALAMA GS",
            value: avg ?? "—",
            note: "AP + DP",
            Icon: Shield,
          },
          {
            label: "GALİBİYET",
            value: wins ?? "—",
            note: losses === null ? "Sonuç raporu yok" : `${losses} mağlubiyet`,
            Icon: Trophy,
          },
          {
            label: "TOPLAM HASAR",
            value:
              total("damage") === null ? "—" : formatMetric(total("damage")),
            note: live ? "Kayıtlı raporlar" : "Örnek raporlar",
            Icon: Flame,
          },
          {
            label: "KALE HASARI",
            value:
              total("castleDamage") === null
                ? "—"
                : formatMetric(total("castleDamage")),
            note:
              total("castleDamage") === null ? "Rapor yok" : "Kayıtlı raporlar",
            Icon: Castle,
          },
          {
            label: "KILL / ÖLÜM",
            value: kd,
            note: live ? "Kayıtlı raporlar" : "Örnek raporlar",
            Icon: Crown,
          },
        ].map(({ label, value, note, Icon }) => (
          <article key={label}>
            <small>
              <Icon size={15} />
              {label}
            </small>
            <strong>{value}</strong>
            <p>{note}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
