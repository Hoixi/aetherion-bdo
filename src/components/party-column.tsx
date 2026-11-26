"use client";

import { PartyIcon } from "./party-icon";
import { partyColor, roleLabel, PARTY_ROLES, PARTY_PRESETS } from "@/lib/party-customization";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { MemberChip, UserPerfStats } from "./member-chip";
import { useState } from "react";
import { Trash2, Pencil } from "lucide-react";
import type { WarAttendanceSummary, AttendanceStatus } from "@/app/api/wars/attendance-history/route";
import { getClassIconUrl, getClassByID } from "@/lib/classes";
import { guvenRengi, type GuvenOzet } from "@/components/guven-rozeti";

/** Özelleştirilmiş başlık ve ortak düzenleyici kullanan sürükle-bırak parti sütunu. */

export const ROLES = PARTY_ROLES.map(key => ({key, label: roleLabel(key), tone: PARTY_PRESETS.find(p => p.role === key)?.color ?? partyColor({role: key})}));

export type PartyMemberData = {
  id: number;
  userId: number;
  asClass?: string | null;
  asSpec?: string | null;
  user: {
    id: number; familyName: string; class: string; ap: number; dp: number; avatarUrl: string;
    guild?: { tag: string; color: string } | null;
    not?: string | null;
  };
};

interface PartyColumnProps {
  onCustomize?: () => void;
  party: { icon?: string; color?: string; description?: string; capacity?: number; id: number; name: string; isDefense: boolean; role?: string; leaderId?: number | null; members: PartyMemberData[] };
  onRename: (partyId: number, name: string) => void;
  onDelete: (partyId: number) => void;
  memberStats?: Record<number, UserPerfStats>;
  currentStatuses?: Record<number, AttendanceStatus>;
  attendanceHistory?: WarAttendanceSummary[];
  /** Parti başına üye sınırı */
  capacity?: number;
  /** userId → güvenilirlik (yalnızca yöneticiye) */
  guven?: Record<number, GuvenOzet>;
  onSecim?: (userId: number) => void;
  seciliId?: number | null;
  /** Yöneticiye: parti liderini seç/kaldır */
  onLider?: (partyId: number, userId: number | null) => void;
}

export function PartyColumn({
  party, onCustomize, onRename, onDelete, memberStats, attendanceHistory,
  currentStatuses, capacity = 20, guven, onSecim, seciliId, onLider,
}: PartyColumnProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(party.name);

  const { setNodeRef, isOver } = useDroppable({ id: `party-${party.id}` });

  capacity = party.capacity ?? capacity;
  const memberIds = party.members.map((m) => `member-${m.userId}`);
  const role = party.role ?? (party.isDefense ? "DEFENSE" : "MAIN");
  const roleMeta = {tone: partyColor(party)};

  const count = party.members.length;
  const avgAp = count ? Math.round(party.members.reduce((s, m) => s + m.user.ap, 0) / count) : 0;
  const avgDp = count ? Math.round(party.members.reduce((s, m) => s + m.user.dp, 0) / count) : 0;

  // İttifak savaşlarında dengeyi görmek için
  const guilds = Array.from(
    party.members.reduce((m, mem) => {
      const g = mem.user.guild;
      if (!g) return m;
      const cur = m.get(g.tag) ?? { tag: g.tag, color: g.color, n: 0 };
      cur.n++;
      m.set(g.tag, cur);
      return m;
    }, new Map<string, { tag: string; color: string; n: number }>()).values(),
  ).sort((a, b) => b.n - a.n);

  // Class dağılımı: bir bakışta "3 Shai 2 Valk" — ikon + sayı
  const siniflar = Array.from(
    party.members.reduce((m, mem) => {
      const c = mem.asClass || mem.user.class; if (!c) return m;
      m.set(c, (m.get(c) ?? 0) + 1); return m;
    }, new Map<string, number>()).entries(),
  ).sort((a, b) => b[1] - a[1]);
  // Ortalama güvenilirlik (yüzdesi olanların) ve kaç kişinin "gelmedi" sicili var
  const guvenli = guven ? party.members.map((m) => guven[m.userId]).filter((g): g is GuvenOzet => !!g && g.yuzde !== null) : [];
  const ortGuven = guvenli.length ? Math.round(guvenli.reduce((s, g) => s + (g.yuzde ?? 0), 0) / guvenli.length) : null;
  const riskli = guven ? party.members.filter((m) => { const g = guven[m.userId]; return g && g.yuzde !== null && g.secildi >= 2 && g.yuzde < 50; }).length : 0;

  function saveName() {
    setEditing(false);
    if (name !== party.name) onRename(party.id, name);
  }

  return (
    <div ref={setNodeRef}
         className="flex-shrink-0 w-[268px] rounded-xl border transition-colors bg-bdo-surface"
         style={{
           borderColor: isOver ? "var(--tw-ring-color, #e8b451)" : roleMeta.tone + "33",
           boxShadow: isOver ? `0 0 0 1px ${roleMeta.tone}` : undefined,
         }}>
      {/* Başlık */}
      <div className="px-3 pt-2.5 pb-2 border-b border-bdo-border">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCustomize} aria-label={`${party.name} özelleştir`} title="Partiyi özelleştir"><PartyIcon {...party} /></button>
          {editing ? (
            <input value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName}
                   onKeyDown={(e) => e.key === "Enter" && saveName()} autoFocus
                   className="bg-transparent border-b border-bdo-gold text-[13px] font-semibold
                              text-bdo-text-primary focus:outline-none flex-1 min-w-0" />
          ) : (
            <button onClick={() => setEditing(true)}
                    className="group flex items-center gap-1.5 text-[13px] font-semibold
                               text-bdo-text-primary flex-1 min-w-0">
              <span className="truncate">{party.name}</span>
              <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-60 shrink-0" />
            </button>
          )}
          <span className="text-[11px] font-mono shrink-0"
                style={{ color: count >= capacity ? "#ef5f5f" : undefined }}>
            <span className="text-bdo-text-primary">{count}</span>
            <span className="text-bdo-text-secondary">/{capacity}</span>
          </span>
        </div>

        <button type="button" onClick={onCustomize} className="mt-2 text-xs hover:underline" style={{color: roleMeta.tone}}>{roleLabel(role)} · Düzenle</button>
        {party.description && <p className="text-[11px] text-bdo-text-secondary mt-1 whitespace-pre-wrap break-words">{party.description}</p>}
        {/* Class dağılımı */}
        {siniflar.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 mt-2">
            {siniflar.map(([c, n]) => {
              const icon = getClassIconUrl(c);
              return (
                <span key={c} title={`${getClassByID(c)?.name ?? c} × ${n}`}
                      className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-mono bg-bdo-bg border border-bdo-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {icon ? <img src={icon} alt="" className="w-3 h-3 opacity-80" /> : <span>{c}</span>}
                  <span className="text-bdo-text-muted">{n}</span>
                </span>
              );
            })}
          </div>
        )}

        {/* Ortalama gear + klan dağılımı */}
        {count > 0 && (
          <div className="flex items-center gap-2 mt-2 text-[10px] font-mono">
            <span className="text-bdo-text-muted" title="Ortalama AP / DP">
              {avgAp}/{avgDp}
            </span>
            <span className="text-bdo-gold" title="Ortalama gear puanı">GS {avgAp + avgDp}</span>
            {ortGuven !== null && (
              <span title={`Ortalama katılım güvenilirliği (${guvenli.length} kişi)${riskli ? ` · ${riskli} kişinin gelmeme sicili var` : ""}`}
                    style={{ color: guvenRengi({ yuzde: ortGuven } as GuvenOzet) }}>
                %{ortGuven}{riskli > 0 && <span style={{ color: "var(--t-bad)" }}> ⚠{riskli}</span>}
              </span>
            )}
            {guilds.length > 0 && (
              <span className="ml-auto flex items-center gap-1">
                {guilds.map((g) => (
                  <span key={g.tag} title={`${g.tag}: ${g.n} kişi`}
                        className="text-[9px] font-bold uppercase tracking-wider"
                        style={{ color: g.color }}>{g.tag}&nbsp;{g.n}</span>
                ))}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Üyeler */}
      <SortableContext items={memberIds} strategy={verticalListSortingStrategy}>
        <div className="p-2 space-y-1.5 min-h-[72px]">
          {count === 0 && (
            <div className="border border-dashed border-bdo-border rounded-lg py-6 text-center
                            text-[11px] text-bdo-text-secondary">
              Buraya sürükle
            </div>
          )}
          {party.members.map((m) => (
            <MemberChip key={`member-${m.userId}`} id={`member-${m.userId}`} user={m.user}
                        perf={memberStats?.[m.userId]} attendanceHistory={attendanceHistory}
                        currentStatus={currentStatuses?.[m.userId]} asClass={m.asClass}
                        guven={guven ? guven[m.userId] ?? null : undefined}
                        onSecim={onSecim} secili={seciliId === m.userId}
                        lider={party.leaderId === m.userId}
                        onLider={onLider ? (uid) => onLider(party.id, party.leaderId === uid ? null : uid) : undefined} />
          ))}
        </div>
      </SortableContext>

      <div className="px-3 pb-2">
        <button onClick={() => onDelete(party.id)}
                className="flex items-center gap-1 text-[10px] text-bdo-text-secondary
                           hover:text-red-400 transition-colors">
          <Trash2 className="w-3 h-3" /> Partiyi sil
        </button>
      </div>
    </div>
  );
}
