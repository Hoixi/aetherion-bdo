import type { ReactNode } from "react";
import { Swords, Sword, Flame, Wind, Crosshair, Target, Shield, ShieldCheck, Crown, Zap, HeartPulse, Eye, Flag, Users, Skull, Bomb, Compass, Footprints, Mountain, Star, Axe } from "lucide-react";
import { partyColor } from "@/lib/party-customization";
const registry = { Swords, Sword, Flame, Wind, Crosshair, Target, Shield, ShieldCheck, Crown, Zap, HeartPulse, Eye, Flag, Users, Skull, Bomb, Compass, Footprints, Mountain, Star, Axe };
export function getPartyIcon(icon?: string | null, defense = false) {
  return icon && Object.prototype.hasOwnProperty.call(registry, icon) ? registry[icon as keyof typeof registry] : defense ? Shield : Swords;
}
export function PartyIcon({ icon, color, role, isDefense, className = "", children }: { children?: ReactNode; icon?: string | null; color?: string | null; role?: string; isDefense?: boolean; className?: string }) {
  const Icon = getPartyIcon(icon, isDefense || role === "DEFENSE");
  const tone = partyColor({color, role, isDefense});
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-2 ${className}`} style={{display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 8, borderRadius: 8, borderWidth: 1, color: tone, backgroundColor: tone + "18", borderColor: tone + "40"}}>{children ?? <Icon color={tone} size={18} aria-hidden="true" />}</span>;
}
