import { hasPermission } from "./permissions";
import { recorded } from "./command";
import { z } from "zod";
import { BDO_CLASSES, hasClassVariants } from "./classes";
import {
  selfPlayerId,
  allianceOf,
  membership,
  nextState,
  DomainError,
  type Workspace,
} from "./model";
export const entrySchema = z.object({
  id: z.string().max(100),
  guildId: z.string().max(100),
  kind: z.enum(["announcement", "clip", "application"]),
  title: z.string().trim().min(3).max(100),
  body: z.string().trim().max(4000),
  url: z.string().max(500).default(""),
  author: z.string().max(100),
  createdAt: z.string(),
  status: z.enum(["open", "accepted", "rejected"]).default("open"),
});
export type Entry = z.infer<typeof entrySchema>;
export const integrationSchema = z.object({
  serverId: z.string().regex(/^\d{17,20}$/),
  channelId: z.string().regex(/^\d{17,20}$/),
  memberRoleId: z
    .string()
    .regex(/^\d{17,20}$/)
    .or(z.literal("")),
  officerRoleId: z
    .string()
    .regex(/^\d{17,20}$/)
    .or(z.literal("")),
  announcements: z.boolean(),
  roster: z.boolean(),
  scheduledEvents: z.boolean().optional(),
});
export type Integration = z.infer<typeof integrationSchema>;
export type Modules = {
  entries: Entry[];
  integrations: Record<string, Integration>;
};
export function modules(s: Workspace): Modules {
  return s.modules ?? { entries: [], integrations: {} };
}
function saveEntryImpl(
  s: Workspace,
  input: { kind: Entry["kind"]; title: string; body: string; url?: string },
) {
  if (!membership(s) || s.scope === "ally")
    throw new DomainError("FORBIDDEN", "Kendi guild alanına dönmelisin.");
  if (
    input.kind === "announcement" &&
    !hasPermission(s, "announcements.manage")
  )
    throw new DomainError("FORBIDDEN", "Duyuru için yönetici yetkisi gerekli.");
  if (input.url) {
    const url = new URL(input.url);
    if (url.protocol !== "https:")
      throw new DomainError("INVALID_URL", "HTTPS bağlantısı kullan.");
    if (
      input.kind === "clip" &&
      ![
        "www.youtube.com",
        "youtube.com",
        "youtu.be",
        "clips.twitch.tv",
        "www.twitch.tv",
        "twitch.tv",
        "streamable.com",
      ].includes(url.hostname)
    )
      throw new DomainError(
        "INVALID_URL",
        "YouTube, Twitch veya Streamable bağlantısı kullan.",
      );
  }
  const entry = entrySchema.parse({
    ...input,
    url: input.url ?? "",
    id: crypto.randomUUID(),
    guildId: s.activeGuildId,
    author: s.actorId,
    createdAt: new Date().toISOString(),
    status: "open",
  });
  return nextState(s, "İçerik kaydedildi", (d) => {
    d.modules = modules(d);
    d.modules.entries.unshift(entry);
  });
}
function deleteEntryImpl(s: Workspace, id: string) {
  const entry = modules(s).entries.find((e) => e.id === id);
  if (
    !entry ||
    entry.guildId !== s.activeGuildId ||
    (!hasPermission(
      s,
      entry.kind === "application"
        ? "applications.manage"
        : "announcements.manage",
    ) &&
      entry.author !== s.actorId) ||
    s.scope === "ally"
  )
    throw new DomainError("FORBIDDEN", "Bu içerikte düzenleme yetkin yok.");
  return nextState(s, "İçerik silindi", (d) => {
    d.modules = modules(d);
    d.modules.entries = d.modules.entries.filter((e) => e.id !== id);
  });
}
function reviewApplicationImpl(
  s: Workspace,
  id: string,
  status: "accepted" | "rejected",
) {
  if (
    !hasPermission(s, "applications.manage") ||
    !["accepted", "rejected"].includes(status)
  )
    throw new DomainError("FORBIDDEN", "Yönetici yetkisi gerekli.");
  const e = modules(s).entries.find(
    (e) =>
      e.id === id && e.guildId === s.activeGuildId && e.kind === "application",
  );
  if (!e) throw new DomainError("NOT_FOUND", "Başvuru bulunamadı.");
  return nextState(s, "Başvuru değerlendirildi", (d) => {
    d.modules = modules(d);
    d.modules.entries.find((e) => e.id === id)!.status = status;
  });
}
function saveIntegrationImpl(s: Workspace, input: Integration) {
  if (membership(s)?.role !== "owner" || s.scope === "ally")
    throw new DomainError(
      "FORBIDDEN",
      "Bağlantıyı yalnızca guild sahibi düzenleyebilir.",
    );
  const config = integrationSchema.parse(input);
  return nextState(s, "Discord ayarları kaydedildi", (d) => {
    d.modules = modules(d);
    d.modules.integrations[s.activeGuildId] = config;
  });
}
function updateGuildImpl(
  s: Workspace,
  input: { name: string; tag: string; description: string; color: string },
) {
  if (membership(s)?.role !== "owner" || s.scope === "ally")
    throw new DomainError("FORBIDDEN", "Guild sahibi yetkisi gerekli.");
  const v = z
    .object({
      name: z.string().trim().min(3).max(40),
      tag: z.string().regex(/^[A-Z0-9]{2,5}$/),
      description: z.string().max(500),
      color: z.string().regex(/^#[0-9a-f]{6}$/i),
    })
    .parse(input);
  if (
    s.guilds.some(
      (g) =>
        g.id !== s.activeGuildId &&
        (g.tag === v.tag || g.name.toLowerCase() === v.name.toLowerCase()),
    )
  )
    throw new DomainError("DUPLICATE", "Bu isim veya etiket kullanımda.");
  return nextState(s, "Guild bilgileri güncellendi", (d) =>
    Object.assign(
      d.guilds.find((g) => g.id === d.activeGuildId)!,
      v,
    ),
  );
}

export const saveEntry = recorded("saveEntry", saveEntryImpl);
export const deleteEntry = recorded("deleteEntry", deleteEntryImpl);
export const reviewApplication = recorded(
  "reviewApplication",
  reviewApplicationImpl,
);
export const saveIntegration = recorded("saveIntegration", saveIntegrationImpl);
function saveAllianceIntegrationImpl(s: Workspace, input: Integration) {
  const alliance = allianceOf(s);
  if (!alliance || alliance.ownerGuildId !== s.activeGuildId || membership(s)?.role !== "owner" || s.scope === "ally")
    throw new DomainError("FORBIDDEN", "İttifak bağlantısını kurucu guild sahibi düzenleyebilir.");
  const config = integrationSchema.parse(input);
  return nextState(s, "İttifak Discord bağlantısı kaydedildi", (d) => { d.alliances.find((a) => a.id === alliance.id)!.discord = config; });
}
export const saveAllianceIntegration = recorded("saveAllianceIntegration", saveAllianceIntegrationImpl);
export const updateGuild = recorded("updateGuild", updateGuildImpl);
function updateProfileImpl(
  s: Workspace,
  input: {
    name: string;
    classId: string;
    spec: string;
    ap: number;
    dp: number;
    alternatives: Array<{ classId: string; spec: string }>;
  },
) {
  if (!membership(s) || s.scope === "ally")
    throw new DomainError("FORBIDDEN", "Kendi guild alanına dön.");
  const c = z.object({
    classId: z.string(),
    spec: z.enum(["awakening", "succession"]),
  });
  const v = z
    .object({
      name: z.string().trim().min(2).max(40),
      classId: z.string(),
      spec: z.enum(["awakening", "succession"]),
      ap: z.number().int().min(0).max(999),
      dp: z.number().int().min(0).max(999),
      alternatives: z.array(c).max(5),
    })
    .parse(input);
  if (
    [v, ...v.alternatives].some(
      (x) =>
        !BDO_CLASSES.some((c) => c.id === x.classId) ||
        (!hasClassVariants(x.classId) && x.spec !== "awakening"),
    )
  )
    throw new DomainError("INVALID_CLASS", "Geçerli sınıf/spec seç.");
  const id = selfPlayerId(s);
  if (
    s.players.some(
      (p) =>
        p.guildId === s.activeGuildId &&
        p.name.toLowerCase() === v.name.toLowerCase() &&
        p.id !== id,
    )
  )
    throw new DomainError("DUPLICATE_PLAYER", "Bu oyuncu adı kullanımda.");
  return nextState(s, "Karakter profili güncellendi", (d) => {
    const old = d.players.find(
      (p) => p.id === id && p.guildId === d.activeGuildId,
    );
    if (old) Object.assign(old, v);
    else
      d.players.push({
        ...v,
        id,
        guildId: d.activeGuildId,
        attendance: null,
        form: null,
        kills: null,
        deaths: null,
        damage: null,
      });
  });
}
export const updateProfile = recorded("updateProfile", updateProfileImpl);
