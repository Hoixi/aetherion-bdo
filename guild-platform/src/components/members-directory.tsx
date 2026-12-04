"use client";
import { hasPermission } from "../lib/permissions";
import { useState } from "react";
import Link from "next/link";
import {
  Search,
  Upload,
  Shield,
  CalendarCheck,
  ArrowDownUp,
  LayoutGrid,
  List,
  Users,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { selectedGuildIds, visibleWars } from "../lib/model";
import { performancePlayers } from "../lib/reports";
import { getClassByID } from "../lib/classes";
import {
  playerRole,
  roleName,
  playerHref,
  memberRoleInfo,
} from "../lib/player-views";
import { CharacterBackdrop, CharacterPortrait } from "./character-art";
import { EmptyState, PlayerName } from "./ui";
export function MembersDirectory() {
  const { state } = useWorkspace();
  const [query, setQuery] = useState(""),
    [guildId, setGuildId] = useState("all"),
    [sort, setSort] = useState<"gear" | "attendance" | "name">("gear"),
    [view, setView] = useState<"grid" | "list">("grid"),
    [alternatives, setAlternatives] = useState(false);
  const ids = selectedGuildIds(state),
    guilds = state.guilds.filter((g) => ids.includes(g.id));
  const selected = guilds.some((g) => g.id === guildId) ? guildId : "all";
  const wars = visibleWars(state);
  const source = performancePlayers(state);
  const count = (id: string) =>
    wars.filter((w) => w.participantIds.includes(id)).length;
  const players = source
    .filter((p) => {
      const guild = state.guilds.find((g) => g.id === p.guildId);
      return (
        (selected === "all" || p.guildId === selected) &&
        (!alternatives || p.alternatives.length > 0) &&
        `${p.name} ${getClassByID(p.classId)?.name ?? ""} ${memberRoleInfo(state, p).name} ${guild?.name ?? ""} ${guild?.tag ?? ""}`
          .toLocaleLowerCase("tr")
          .includes(query.trim().toLocaleLowerCase("tr"))
      );
    })
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, "tr")
        : sort === "attendance"
          ? (b.attendance ?? -1) - (a.attendance ?? -1) ||
            a.name.localeCompare(b.name, "tr")
          : b.ap + b.dp - (a.ap + a.dp) || a.name.localeCompare(b.name, "tr"),
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OYUNCULAR & KARAKTERLER</div>
          <h1>Guild’inin asıl gücü.</h1>
          <p>
            Karakterler, roller ve savaş hazırlığı. Bir üyeye tıklayarak
            profilini aç.
          </p>
        </div>
        {hasPermission(state, "members.manage") && (
          <Link className="button primary" href="/settings#import">
            <Upload size={16} />
            Üyeleri içe aktar
          </Link>
        )}
      </div>
      <div className="directory-toolbar">
        <label className="search-field">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label="Üye ara"
            placeholder="İsim, sınıf ya da rol ara"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div
          className="directory-guilds"
          role="group"
          aria-label="Üye guild filtresi"
        >
          <button
            className={selected === "all" ? "active" : ""}
            aria-pressed={selected === "all"}
            onClick={() => setGuildId("all")}
          >
            Hepsi
          </button>
          {guilds.map((g) => (
            <button
              key={g.id}
              aria-pressed={selected === g.id}
              className={selected === g.id ? "active" : ""}
              onClick={() => setGuildId(g.id)}
            >
              {g.tag}
            </button>
          ))}
        </div>
        <div
          className="directory-sort"
          role="group"
          aria-label="Üyeleri sırala"
        >
          <span>
            <ArrowDownUp size={13} />
            Sırala
          </span>
          {(
            [
              { id: "gear", label: "Gear" },
              { id: "attendance", label: "Katılım" },
              { id: "name", label: "İsim" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              className={sort === option.id ? "active" : ""}
              aria-pressed={sort === option.id}
              onClick={() => setSort(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="directory-view" role="group" aria-label="Üye görünümü">
          <button
            className="icon-button"
            aria-label="Kart görünümü"
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
          >
            <LayoutGrid size={17} />
          </button>
          <button
            className="icon-button"
            aria-label="Liste görünümü"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            <List size={18} />
          </button>
        </div>
      </div>
      <div className="directory-meta">
        <label className="check-field compact">
          <input
            type="checkbox"
            checked={alternatives}
            onChange={(e) => setAlternatives(e.target.checked)}
          />
          Alternatif karakteri olanlar
        </label>
        <span role="status">{players.length} oyuncu</span>
      </div>
      {!players.length ? (
        <EmptyState
          title="Aramana uygun üye yok"
          description="Aramayı veya guild filtresini değiştir. Yeni üyeleri ayarlardan aktarabilirsin."
        />
      ) : view === "grid" ? (
        <div className="member-card-grid">
          {players.map((p) => {
            const guild = state.guilds.find((g) => g.id === p.guildId);
            const role = playerRole(state, p);
            return (
              <Link
                className="directory-member-card"
                href={playerHref(p.id)}
                key={p.id}
                aria-label={`${p.name} profilini aç`}
              >
                <CharacterBackdrop classId={p.classId} spec={p.spec} />
                <CharacterPortrait classId={p.classId} spec={p.spec} />
                <div className="directory-member-copy">
                  <div className="member-name-row">
                    <strong title={p.name}>{p.name}</strong>
                    <span className="member-guild-tag">{guild?.tag}</span>
                  </div>
                  <p>
                    {getClassByID(p.classId)?.name ?? "Sınıf belirtilmedi"} ·{" "}
                    {p.spec === "succession" ? "Succ" : "Awak"}
                  </p>
                  <div className="member-card-bottom">
                    <span className={`member-role role-${role}`} title={memberRoleInfo(state,p).name} style={{borderColor:memberRoleInfo(state,p).color+'88'}}><i aria-hidden="true" style={{backgroundColor:memberRoleInfo(state,p).color}}/>
                      {memberRoleInfo(state, p).name === "Üye"
                        ? (guild?.name ?? "Üye")
                        : memberRoleInfo(state, p).name}
                    </span>
                    <span
                      className="member-attendance"
                      title={`${count(p.id)} görünür savaşta katılım kaydı`}
                    >
                      <CalendarCheck size={12} aria-hidden="true" />
                      {count(p.id)}
                    </span>
                  </div>
                </div>
                <div className="member-gear">
                  <strong>
                    <Shield size={13} aria-hidden="true" />
                    {p.ap + p.dp}
                  </strong>
                  <small>
                    {p.ap} / {p.dp}
                  </small>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="data-table-wrap">
          <table>
            <thead>
              <tr>
                <th>OYUNCU / KARAKTER</th>
                <th>GUILD / ROL</th>
                <th>AP / DP</th>
                <th>GS</th>
                <th>KATILIM</th>
                <th>ALTERNATİF</th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={playerHref(p.id)} className="member-table-link">
                      <PlayerName player={p} />
                    </Link>
                  </td>
                  <td>
                    {state.guilds.find((g) => g.id === p.guildId)?.tag}
                    <small className="table-subline">
                      {roleName(playerRole(state, p))}
                    </small>
                  </td>
                  <td>
                    {p.ap} / {p.dp}
                  </td>
                  <td>{p.ap + p.dp}</td>
                  <td>
                    {count(p.id)} savaş
                    <small className="table-subline">
                      {p.attendance === null
                        ? "Rapor yok"
                        : `Son 5: %${p.attendance}`}
                    </small>
                  </td>
                  <td>{p.alternatives.length ? p.alternatives.length : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="privacy-note">
        <Users size={16} aria-hidden="true" />
        Yalnızca kendi guild ve ittifak alanındaki üyeler görünür. Katılım
        sayıları erişebildiğin savaşlardan hesaplanır.
      </div>
    </>
  );
}
