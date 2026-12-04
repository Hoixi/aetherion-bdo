export const ICON_CATEGORIES = {
  Combat: ["Swords", "Sword", "Flame", "Skull", "Bomb", "Axe"],
  Ranged: ["Crosshair", "Target"],
  Defense: ["Shield", "ShieldCheck"],
  Mobility: ["Wind", "Zap", "Footprints"],
  Support: ["HeartPulse"],
  Leadership: ["Crown", "Flag"],
  Utility: ["Eye", "Compass"],
  General: ["Users", "Mountain", "Star"],
} as const;
export const ICON_IDS: readonly string[] =
  Object.values(ICON_CATEGORIES).flat();
export const PARTY_ROLES = [
  "ENGAGE",
  "BOMB",
  "FLEX",
  "LONG_RANGE",
  "MID_RANGE",
  "DEFENSE",
  "SUPPORT",
  "SCOUT",
  "CUSTOM",
  "MAIN",
  "FLANK",
] as const;
export const roleLabel = (role = "MAIN") =>
  role
    .toLowerCase()
    .split("_")
    .map((s) => s[0]?.toUpperCase() + s.slice(1))
    .join(" ");
export const validColor = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
export function partyColor(p: {
  color?: string | null;
  role?: string;
  isDefense?: boolean;
}) {
  return validColor(p.color)
    ? p.color
    : p.isDefense || p.role === "DEFENSE"
      ? "#4BB98B"
      : p.role === "FLANK"
        ? "#A78BFA"
        : "#EF6464";
}
export interface PartyCustomization {
  name: string;
  icon: string;
  color: string;
  role: string;
  description: string;
  capacity: number;
}
export const PARTY_PRESETS: PartyCustomization[] = [
  ["Engage", "Swords", "#EF6464", "İlk teması başlat ve ana gruba giriş aç."],
  [
    "Bomb",
    "Flame",
    "#EF6464",
    "Koordineli ani hasarla öncelikli hedefleri indir.",
  ],
  [
    "Flex",
    "Wind",
    "#EF6464",
    "Savaşın ihtiyacına göre pozisyon ve görev değiştir.",
  ],
  [
    "Long Range",
    "Crosshair",
    "#579CE4",
    "Uzun menzilden baskı kur ve hedefleri takip et.",
  ],
  [
    "Mid Range",
    "Target",
    "#579CE4",
    "Orta menzilden ana gruba hasar desteği sağla.",
  ],
  [
    "Defense",
    "Shield",
    "#4BB98B",
    "Kaleyi ve kritik savunma noktalarını koru.",
  ],
  [
    "Support",
    "HeartPulse",
    "#A78BFA",
    "İyileştirme ve güçlendirmelerle grubu destekle.",
  ],
  [
    "Scout",
    "Eye",
    "#EAB94D",
    "Rakip hareketlerini izle ve komutana bilgi aktar.",
  ],
].map(([name, icon, color, description]) => ({
  name: name + " Party",
  icon,
  color,
  description,
  role: name.toUpperCase().replaceAll(" ", "_"),
  capacity: 5,
}));
export function validateParty(body: Record<string, unknown>): string | null {
  if (
    body.name !== undefined &&
    (typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.length > 80)
  )
    return "Parti adı 1–80 karakter olmalı.";
  if (
    body.icon !== undefined &&
    (typeof body.icon !== "string" || !ICON_IDS.includes(body.icon))
  )
    return "Geçersiz ikon.";
  if (body.color !== undefined && !validColor(body.color))
    return "Geçerli bir HEX renk girin.";
  if (
    body.description !== undefined &&
    (typeof body.description !== "string" || body.description.length > 1000)
  )
    return "Açıklama en fazla 1000 karakter olmalı.";
  if (
    body.role !== undefined &&
    !PARTY_ROLES.includes(body.role as (typeof PARTY_ROLES)[number])
  )
    return "Geçersiz rol.";
  if (
    body.capacity !== undefined &&
    (typeof body.capacity !== "number" ||
      !Number.isInteger(body.capacity) ||
      body.capacity < 1 ||
      body.capacity > 20)
  )
    return "Kapasite 1–20 arasında olmalı.";
  return null;
}
