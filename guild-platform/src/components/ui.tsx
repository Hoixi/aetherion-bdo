"use client";
import Image from "next/image";
import { useEffect, useId, useRef, type ReactNode } from "react";
import {
  X,
  Swords,
  Sword,
  Flame,
  Wind,
  Crosshair,
  Target,
  Shield,
  ShieldCheck,
  Crown,
  Zap,
  HeartPulse,
  Eye,
  Flag,
  Users,
  Skull,
  Bomb,
  Compass,
  Footprints,
  Mountain,
  Star,
  Axe,
} from "lucide-react";
import { getClassByID, getClassIconUrl } from "../lib/classes";
import { validColor } from "../lib/party-options";
import type { Player } from "../lib/model";
export const iconRegistry = {
  Swords,
  Sword,
  Flame,
  Wind,
  Crosshair,
  Target,
  Shield,
  ShieldCheck,
  Crown,
  Zap,
  HeartPulse,
  Eye,
  Flag,
  Users,
  Skull,
  Bomb,
  Compass,
  Footprints,
  Mountain,
  Star,
  Axe,
};
export function PartyIcon({
  icon,
  color,
  large = false,
}: {
  icon: string;
  color: string;
  large?: boolean;
}) {
  const Icon = Object.prototype.hasOwnProperty.call(iconRegistry, icon)
    ? iconRegistry[icon as keyof typeof iconRegistry]
    : Swords;
  const safe = validColor(color) ? color : "#d6aa62";
  return (
    <span
      className={`party-icon${large ? " large" : ""}`}
      style={{ color: safe, backgroundColor: `${safe}18` }}
    >
      <Icon size={large ? 24 : 19} aria-hidden="true" />
    </span>
  );
}
export function ClassIcon({ classId }: { classId: string }) {
  const src = getClassIconUrl(classId);
  return (
    <span className="class-icon">
      {src ? (
        <Image src={src} width={24} height={24} alt="" unoptimized />
      ) : (
        <Shield size={20} aria-hidden="true" />
      )}
    </span>
  );
}
export function PlayerName({
  player,
  compact = false,
}: {
  player: Player;
  compact?: boolean;
}) {
  return (
    <div className="player-identity">
      <ClassIcon classId={player.classId} />
      <span>
        <strong>{player.name}</strong>
        {!compact && (
          <small>
            {getClassByID(player.classId)?.name ?? player.classId} ·{" "}
            {player.spec === "succession" ? "Succession" : "Awakening"}
          </small>
        )}
      </span>
    </div>
  );
}
export function GuildEmblem({ tag, color }: { tag: string; color: string }) {
  return (
    <span
      className="guild-emblem"
      style={{ color, backgroundColor: `${color}18` }}
    >
      {tag.slice(0, 1)}
    </span>
  );
}
export function Dialog({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    titleId = useId();
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog${wide ? " dialog-wide" : ""}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Pencereyi kapat"
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Shield size={25} aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function formatDate(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    weekday: "long",
    timeZone: "Europe/Istanbul",
  }).format(new Date(value));
}
export function formatTime(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(new Date(value));
}
export function formatMetric(value: number | null) {
  return value === null
    ? "—"
    : new Intl.NumberFormat("tr-TR", {
        notation: value >= 1000000 ? "compact" : "standard",
        maximumFractionDigits: 1,
      }).format(value);
}
export function downloadJson(value: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
