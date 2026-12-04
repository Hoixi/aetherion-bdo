"use client";
import Link from "next/link";
import { useWorkspace } from "./workspace-provider";
import { canViewParties } from "../lib/permissions";
import { Users, Layers, Flame } from "lucide-react";
export function WarTabs({
  warId,
  active,
  count,
}: {
  warId: string;
  active: "attendance" | "parties" | "report";
  count?: number;
}) {
  const { state } = useWorkspace();
  return (
    <nav className="war-detail-tabs" aria-label="Savaş bölümleri">
      {[
        {
          id: "attendance",
          label: "Katılım",
          href: `/wars/${warId}`,
          Icon: Users,
        },
        {
          id: "parties",
          label: "Partiler",
          href: `/wars/${warId}/party`,
          Icon: Layers,
        },
        {
          id: "report",
          label: "Hasar raporu",
          href: `/reports?war=${encodeURIComponent(warId)}`,
          Icon: Flame,
        },
      ].filter((tab) => tab.id !== "parties" || canViewParties(state)).map(({ id, label, href, Icon }) => (
        <Link
          className={active === id ? "active" : ""}
          aria-current={active === id ? "page" : undefined}
          href={href}
          key={id}
        >
          <Icon size={15} aria-hidden="true" />
          {label}
          {id === "attendance" && count !== undefined && <small>{count}</small>}
        </Link>
      ))}
    </nav>
  );
}
