import {
  hasPermission,
  anyManagementPermission,
  type GuildRole,
  type Permission,
} from "./permissions";
import type { CombatReport } from "./reports";
import type { BotGroup } from "./bot-groups";
import { recorded } from "./command";
import type { Modules, Integration } from "./operations";
import { BDO_CLASSES, hasClassVariants } from "./classes";
import { validateParty, type PartyCustomization } from "./party-options";
export type Scope = "mine" | "ally" | "alliance";
export type Role = "owner" | "commander" | "member";
export type Guild = {
  id: string;
  name: string;
  tag: string;
  region: string;
  color: string;
  description: string;
};
export type Character = { classId: string; spec: string };
export type Player = Character & {
  id: string;
  guildId: string;
  name: string;
  ap: number;
  dp: number;
  alternatives: Character[];
  attendance: number | null;
  form: number | null;
  kills: number | null;
  deaths: number | null;
  damage: number | null;
  castleDamage?: number | null;
  siteRole?: Role;
  siteRoleId?: string;
};
export type Alliance = {
  id: string;
  name: string;
  guildIds: string[];
  ownerGuildId: string;
  discord?: Integration;
};
export type Party = PartyCustomization & {
  id: string;
  guildId: string;
  playerIds: string[];
  leaderId: string | null;
};
export type War = {
  id: string;
  title: string;
  kind: "NODE_WAR" | "SIEGE" | "EVENT";
  tier: string;
  date: string;
  ownerGuildId: string;
  allianceId: string | null;
  capacity: number;
  participantIds: string[];
  parties: Party[];
  characters: Record<string, Character>;
  notes: string;
  result?: "win" | "loss" | "draw";
  responses?: Record<
    string,
    { status: "attending" | "declined"; note: string }
  >;
};
export type Audit = { id: string; at: string; action: string; guildId: string };
export type Workspace = {
  botGroups?: BotGroup[];
  roles?: GuildRole[];
  reports?: CombatReport[];
  modules?: Modules;
  schemaVersion: 1;
  revision: number;
  actorId: string;
  activeGuildId: string;
  scope: Scope;
  guilds: Guild[];
  memberships: Array<{
    userId: string;
    guildId: string;
    role: Role;
    roleId?: string;
    roleSource?: "manual" | "discord";
  }>;
  alliances: Alliance[];
  players: Player[];
  wars: War[];
  platformCodeUses: number;
  audit: Audit[];
  mapPoints: Array<{
    id: number;
    guildId: string;
    label: string;
    nx: number;
    ny: number;
    space?: "world" | "edania";
  }>;
};
export class DomainError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
function fail(code: string, message: string): never {
  throw new DomainError(code, message);
}
export function myGuild(state: Workspace) {
  return state.guilds.find((g) => g.id === state.activeGuildId)!;
}
export function selfPlayerId(state: Workspace) {
  return state.actorId === "demo-furkan" && state.activeGuildId === "nova"
    ? "n3"
    : `discord:${state.actorId}:${state.activeGuildId}`;
}
export function membership(state: Workspace) {
  return state.memberships.find(
    (m) => m.userId === state.actorId && m.guildId === state.activeGuildId,
  );
}
export function allianceOf(state: Workspace) {
  return (
    state.alliances.find((a) => a.guildIds.includes(state.activeGuildId)) ??
    null
  );
}
export function accessibleGuildIds(state: Workspace) {
  return allianceOf(state)?.guildIds ?? [state.activeGuildId];
}
export function selectedGuildIds(state: Workspace) {
  return state.scope === "alliance"
    ? accessibleGuildIds(state)
    : state.scope === "ally"
      ? accessibleGuildIds(state).filter((id) => id !== state.activeGuildId)
      : [state.activeGuildId];
}
export function visiblePlayers(state: Workspace) {
  return state.players.filter((p) =>
    selectedGuildIds(state).includes(p.guildId),
  );
}
export function canManage(state: Workspace) {
  return anyManagementPermission(state);
}
export function visibleWars(state: Workspace) {
  const alliance = allianceOf(state);
  return state.wars.filter(
    (w) =>
      w.ownerGuildId === state.activeGuildId ||
      (!!alliance && w.allianceId === alliance.id),
  );
}
export function editableWar(state: Workspace, war: War) {
  return (
    hasPermission(state, "party.manage") &&
    (war.ownerGuildId === state.activeGuildId ||
      (state.scope === "alliance" &&
        allianceOf(state)?.id === war.allianceId &&
        allianceOf(state)?.ownerGuildId === state.activeGuildId))
  );
}
export function getWar(state: Workspace, id: string) {
  return (
    visibleWars(state).find((w) => w.id === id) ??
    fail("WAR_FORBIDDEN", "Bu savaş alanınıza veya ittifakınıza ait değil.")
  );
}
export function nextState(
  state: Workspace,
  action: string,
  mutate: (draft: Workspace) => void,
) {
  const draft = structuredClone(state);
  mutate(draft);
  draft.revision++;
  draft.audit = [
    {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      action,
      guildId: draft.activeGuildId,
    },
    ...draft.audit,
  ].slice(0, 50);
  return draft;
}
function requireManager(
  state: Workspace,
  permission: Permission = "war.manage",
) {
  if (!hasPermission(state, permission))
    fail(
      "FORBIDDEN",
      "Bu işlem için guild rolünde yeterli yetkiniz yok veya müttefik görünümündesiniz.",
    );
}
function renameAllianceImpl(state: Workspace, name: string) {
  requireManager(state);
  const alliance = allianceOf(state);
  if (
    !alliance ||
    alliance.ownerGuildId !== state.activeGuildId ||
    membership(state)?.role !== "owner"
  )
    fail(
      "FORBIDDEN",
      "İttifak adını yalnızca kurucu guild sahibi değiştirebilir.",
    );
  if (name.trim().length < 3 || name.trim().length > 40)
    fail("INVALID_NAME", "İttifak adı 3–40 karakter olmalı.");
  return nextState(state, "İttifak adı değiştirildi", (s) => {
    s.alliances.find((a) => a.id === alliance.id)!.name = name.trim();
  });
}
function switchGuildImpl(state: Workspace, id: string) {
  if (
    !state.memberships.some(
      (m) => m.userId === state.actorId && m.guildId === id,
    )
  )
    fail("FORBIDDEN", "Bu guild alanına üyeliğiniz yok.");
  return nextState(state, "Guild alanı değiştirildi", (s) => {
    s.activeGuildId = id;
    s.scope = allianceOf(s) ? "alliance" : "mine";
  });
}
function setScopeImpl(state: Workspace, scope: Scope) {
  if (!["mine", "ally", "alliance"].includes(scope))
    fail("INVALID_SCOPE", "Geçersiz görünüm.");
  if (scope !== "mine" && !allianceOf(state))
    fail("NO_ALLIANCE", "Önce bir ittifak kurmalısınız.");
  return { ...state, scope, revision: state.revision + 1 };
}
function createGuildImpl(
  state: Workspace,
  input: { name: string; tag: string; region: string; code: string },
) {
  if (input.code.trim().toUpperCase() !== "NODEBASE-DEMO")
    fail(
      "INVALID_CODE",
      "Demo için NODEBASE-DEMO platform erişim kodunu kullanın.",
    );
  if (state.platformCodeUses >= 5)
    fail("CODE_EXHAUSTED", "Bu demo kodu en fazla 5 guild alanı açabilir.");
  if (input.name.trim().length < 3 || input.name.trim().length > 40)
    fail("INVALID_NAME", "Guild adı 3–40 karakter olmalı.");
  if (!/^[a-z0-9]{2,5}$/i.test(input.tag))
    fail("INVALID_TAG", "Etiket 2–5 harf veya rakam olmalı.");
  if (!["EU", "MENA", "NA"].includes(input.region))
    fail("INVALID_REGION", "Geçersiz bölge.");
  if (
    state.guilds.some(
      (g) =>
        g.name.toLowerCase() === input.name.trim().toLowerCase() ||
        g.tag === input.tag.toUpperCase(),
    )
  )
    fail("DUPLICATE_GUILD", "Bu isim veya etiket zaten kullanılıyor.");
  return nextState(state, "Erişim koduyla guild açıldı", (s) => {
    const id = crypto.randomUUID();
    s.guilds.push({
      id,
      name: input.name.trim(),
      tag: input.tag.toUpperCase(),
      region: input.region,
      color: "#d6aa62",
      description: "Kendi savaşların, kendi düzenin.",
    });
    s.memberships.push({ userId: s.actorId, guildId: id, role: "owner" });
    s.activeGuildId = id;
    s.scope = "mine";
    s.platformCodeUses++;
  });
}
function createAllianceImpl(state: Workspace, name: string, code: string) {
  requireManager(state);
  if (membership(state)?.role !== "owner")
    fail("FORBIDDEN", "İttifak kurmak için guild sahibi olmalısınız.");
  if (allianceOf(state)) fail("ALREADY_ALLIED", "Zaten bir ittifakınız var.");
  if (name.trim().length < 3 || name.trim().length > 40)
    fail("INVALID_NAME", "İttifak adı 3–40 karakter olmalı.");
  if (code.trim().toUpperCase() !== "VANGUARD-ALLY")
    fail("INVALID_CODE", "Demo ittifak davet kodu: VANGUARD-ALLY.");
  const ally = state.guilds.find((g) => g.id === "vanguard")!;
  if (
    ally.id === state.activeGuildId ||
    state.alliances.some((a) => a.guildIds.includes(ally.id))
  )
    fail("ALLY_UNAVAILABLE", "Bu guild zaten bir ittifakta.");
  return nextState(state, "İttifak daveti kabul edildi", (s) => {
    s.alliances.push({
      id: crypto.randomUUID(),
      name: name.trim(),
      guildIds: [s.activeGuildId, ally.id],
      ownerGuildId: s.activeGuildId,
    });
    s.scope = "alliance";
  });
}
function leaveAllianceImpl(state: Workspace) {
  requireManager(state);
  if (membership(state)?.role !== "owner")
    fail("FORBIDDEN", "İttifaktan yalnızca guild sahibi ayrılabilir.");
  const a = allianceOf(state);
  if (!a) return state;
  return nextState(state, "İttifaktan ayrıldı", (s) => {
    s.alliances = s.alliances.filter((x) => x.id !== a.id);
    s.scope = "mine";
  });
}
function requireWarManager(state: Workspace, id: string) {
  const war = getWar(state, id);
  if (!editableWar(state, war))
    fail("FORBIDDEN", "Bu savaşta düzenleme yetkiniz yok.");
  return war;
}
function savePartyImpl(
  state: Workspace,
  warId: string,
  input: PartyCustomization,
  id?: string,
) {
  const war = requireWarManager(state, warId);
  const error = validateParty({ ...input });
  if (error) fail("INVALID_PARTY", error);
  if (!input.name.trim()) fail("INVALID_PARTY", "Parti adı gerekli.");
  const old = id ? war.parties.find((p) => p.id === id) : null;
  if (id && !old) fail("PARTY_NOT_FOUND", "Parti bulunamadı.");
  if (old && old.playerIds.length > input.capacity)
    fail("PARTY_CAPACITY", "Kapasite mevcut oyuncu sayısından az olamaz.");
  return nextState(
    state,
    id ? "Parti düzenlendi" : "Parti oluşturuldu",
    (s) => {
      const w = s.wars.find((w) => w.id === warId)!;
      if (id)
        Object.assign(
          w.parties.find((p) => p.id === id)!,
          input,
          { name: input.name.trim() },
        );
      else
        w.parties.push({
          ...input,
          name: input.name.trim(),
          id: crypto.randomUUID(),
          guildId: s.activeGuildId,
          playerIds: [],
          leaderId: null,
        });
    },
  );
}
function removePartyImpl(state: Workspace, warId: string, partyId: string) {
  const war = requireWarManager(state, warId);
  if (!war.parties.some((p) => p.id === partyId))
    fail("PARTY_NOT_FOUND", "Parti bulunamadı.");
  return nextState(state, "Parti silindi", (s) => {
    s.wars.find((w) => w.id === warId)!.parties = war.parties.filter(
      (p) => p.id !== partyId,
    );
  });
}
function assignPlayerImpl(
  state: Workspace,
  warId: string,
  playerId: string,
  partyId: string | null,
) {
  const war = requireWarManager(state, warId);
  const player = state.players.find((p) => p.id === playerId);
  if (
    !player ||
    !(
      war.allianceId ? accessibleGuildIds(state) : [state.activeGuildId]
    ).includes(player.guildId)
  )
    fail("PLAYER_FORBIDDEN", "Oyuncu bu savaş alanında değil.");
  if (!war.participantIds.includes(playerId))
    fail("NOT_REGISTERED", "Oyuncu bu savaşa katılım bildirmedi.");
  const target = partyId ? war.parties.find((p) => p.id === partyId) : null;
  if (partyId && !target) fail("PARTY_NOT_FOUND", "Parti bulunamadı.");
  if (
    target &&
    !target.playerIds.includes(playerId) &&
    target.playerIds.length >= target.capacity
  )
    fail("PARTY_CAPACITY", "Hedef partinin kapasitesi dolu.");
  const assigned = new Set(war.parties.flatMap((p) => p.playerIds));
  if (target && !assigned.has(playerId) && assigned.size >= war.capacity)
    fail("WAR_CAPACITY", "Savaşın kadro sınırına ulaşıldı.");
  return nextState(
    state,
    partyId ? "Oyuncu ataması güncellendi" : "Oyuncu havuza alındı",
    (s) => {
      const w = s.wars.find((w) => w.id === warId)!;
      for (const p of w.parties) {
        p.playerIds = p.playerIds.filter((id) => id !== playerId);
        if (p.leaderId === playerId) p.leaderId = null;
      }
      if (partyId)
        w.parties.find((p) => p.id === partyId)!.playerIds.push(playerId);
    },
  );
}
function setLeaderImpl(
  state: Workspace,
  warId: string,
  partyId: string,
  playerId: string | null,
) {
  const w = requireWarManager(state, warId),
    p = w.parties.find((p) => p.id === partyId);
  if (!p) fail("PARTY_NOT_FOUND", "Parti bulunamadı.");
  if (playerId && !p.playerIds.includes(playerId))
    fail("INVALID_LEADER", "Parti lideri o partinin üyesi olmalı.");
  return nextState(state, "Parti lideri güncellendi", (s) => {
    s.wars
      .find((w) => w.id === warId)!
      .parties.find((p) => p.id === partyId)!.leaderId = playerId;
  });
}
function selectCharacterImpl(
  state: Workspace,
  warId: string,
  playerId: string,
  character: Character,
) {
  requireWarManager(state, warId);
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !getWar(state, warId).participantIds.includes(playerId))
    fail("PLAYER_FORBIDDEN", "Oyuncu bu savaşta değil.");
  if (
    ![
      { classId: player.classId, spec: player.spec },
      ...player.alternatives,
    ].some((c) => c.classId === character.classId && c.spec === character.spec)
  )
    fail(
      "CHARACTER_NOT_AVAILABLE",
      "Yalnızca oyuncunun kayıtlı ana veya alternatif karakteri seçilebilir.",
    );
  return nextState(state, "Karakter seçimi güncellendi", (s) => {
    s.wars.find((w) => w.id === warId)!.characters[playerId] = character;
  });
}
function createWarImpl(
  state: Workspace,
  input: {
    title: string;
    date: string;
    capacity: number;
    tier: string;
    shared: boolean;
  },
) {
  requireManager(state);
  if (input.title.trim().length < 3)
    fail("INVALID_TITLE", "Savaş başlığı en az 3 karakter olmalı.");
  if (!Number.isFinite(new Date(input.date).getTime()))
    fail("INVALID_DATE", "Geçerli bir tarih seçin.");
  if (
    !Number.isInteger(input.capacity) ||
    input.capacity < 1 ||
    input.capacity > 100
  )
    fail("INVALID_CAPACITY", "Kadro sınırı 1–100 arasında olmalı.");
  if (input.shared && !allianceOf(state))
    fail("NO_ALLIANCE", "Ortak savaş için bir ittifak gerekli.");
  return nextState(state, "Savaş oluşturuldu", (s) => {
    s.wars.unshift({
      id: crypto.randomUUID(),
      title: input.title.trim(),
      kind: "NODE_WAR",
      tier: input.tier,
      date: new Date(input.date).toISOString(),
      ownerGuildId: s.activeGuildId,
      allianceId: input.shared ? allianceOf(s)!.id : null,
      capacity: input.capacity,
      participantIds: [],
      parties: [],
      characters: {},
      notes: "",
    });
  });
}
function importMembersImpl(state: Workspace, csv: string) {
  requireManager(state, "members.manage");
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length < 2)
    fail("INVALID_CSV", "Başlık ve en az bir oyuncu satırı gerekli.");
  if (lines[0].replaceAll(" ", "").toLowerCase() !== "name,classid,spec,ap,dp")
    fail("INVALID_CSV", "CSV başlığı name,classId,spec,ap,dp olmalı.");
  if (lines.length > 101)
    fail("INVALID_CSV", "Tek seferde en fazla 100 oyuncu aktarılabilir.");
  const rows = lines.slice(1).map((line, index) => {
    const [name, classId, spec, apRaw, dpRaw, ...extra] = line
      .split(",")
      .map((v) => v.trim());
    const ap = Number(apRaw),
      dp = Number(dpRaw);
    if (
      extra.length ||
      !apRaw ||
      !dpRaw ||
      !name ||
      name.length > 40 ||
      !BDO_CLASSES.some((c) => c.id === classId) ||
      !["awakening", "succession"].includes(spec) ||
      (!hasClassVariants(classId) && spec !== "awakening") ||
      !Number.isInteger(ap) ||
      !Number.isInteger(dp) ||
      ap < 0 ||
      ap > 999 ||
      dp < 0 ||
      dp > 999
    )
      fail(
        "INVALID_CSV",
        `${index + 2}. satırı kontrol edin; classId ve spec kayıtlı oyun değerleri olmalı.`,
      );
    return { name, classId, spec, ap, dp };
  });
  const names = new Set<string>();
  for (const r of rows) {
    const n = r.name.toLocaleLowerCase("tr");
    if (
      names.has(n) ||
      state.players.some(
        (p) =>
          p.guildId === state.activeGuildId &&
          p.name.toLocaleLowerCase("tr") === n,
      )
    )
      fail(
        "DUPLICATE_PLAYER",
        `${r.name} zaten kayıtlı veya dosyada tekrarlanıyor.`,
      );
    names.add(n);
  }
  return nextState(state, `${rows.length} üye içe aktarıldı`, (s) => {
    s.players.push(
      ...rows.map((r) => ({
        ...r,
        id: crypto.randomUUID(),
        guildId: s.activeGuildId,
        alternatives: [],
        attendance: null,
        form: null,
        kills: null,
        deaths: null,
        damage: null,
      })),
    );
  });
}
export function exportGuild(state: Workspace) {
  const ids = accessibleGuildIds(state);
  return {
    schemaVersion: state.schemaVersion,
    exportedAt: new Date().toISOString(),
    guild: myGuild(state),
    alliance: allianceOf(state),
    players: state.players.filter((p) => p.guildId === state.activeGuildId),
    reports: (state.reports ?? []).filter((r) =>
      state.players.some(
        (p) => p.id === r.playerId && p.guildId === state.activeGuildId,
      ),
    ),
    entries: (state.modules?.entries ?? []).filter(
      (e) => e.guildId === state.activeGuildId,
    ),
    wars: visibleWars(state).map((w) => ({
      ...w,
      participantIds: w.participantIds.filter((id) =>
        state.players.some((p) => p.id === id && ids.includes(p.guildId)),
      ),
    })),
  };
}
export function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<Workspace>;
  return (
    v.schemaVersion === 1 &&
    typeof v.revision === "number" &&
    typeof v.actorId === "string" &&
    typeof v.activeGuildId === "string" &&
    ["mine", "ally", "alliance"].includes(v.scope ?? "") &&
    Array.isArray(v.guilds) &&
    v.guilds.every(
      (g) => g && typeof g.id === "string" && typeof g.name === "string",
    ) &&
    v.guilds.some((g) => g.id === v.activeGuildId) &&
    Array.isArray(v.memberships) &&
    v.memberships.some(
      (m) => m.userId === v.actorId && m.guildId === v.activeGuildId,
    ) &&
    Array.isArray(v.players) &&
    v.players.every(
      (p) => p && typeof p.id === "string" && Array.isArray(p.alternatives),
    ) &&
    Array.isArray(v.alliances) &&
    v.alliances.every((a) => a && Array.isArray(a.guildIds)) &&
    Array.isArray(v.wars) &&
    v.wars.every(
      (w) =>
        w &&
        Array.isArray(w.parties) &&
        Array.isArray(w.participantIds) &&
        w.characters &&
        w.parties.every((p) => Array.isArray(p.playerIds)),
    ) &&
    Array.isArray(v.audit) &&
    typeof v.platformCodeUses === "number" &&
    Array.isArray(v.mapPoints)
  );
}

function registerPlayerImpl(state: Workspace, warId: string, playerId: string) {
  const war = requireWarManager(state, warId);
  const p = state.players.find((p) => p.id === playerId);
  if (
    !p ||
    !(
      war.allianceId ? accessibleGuildIds(state) : [state.activeGuildId]
    ).includes(p.guildId)
  )
    fail("PLAYER_FORBIDDEN", "Bu oyuncu savaş alanınıza ait değil.");
  if (war.participantIds.includes(playerId)) return state;
  return nextState(state, "Oyuncu katılım listesine eklendi", (s) => {
    s.wars.find((w) => w.id === warId)!.participantIds.push(playerId);
  });
}
function addMapPointImpl(
  state: Workspace,
  input: { label: string; nx: number; ny: number; space?: "world" | "edania" },
) {
  requireManager(state, "map.manage");
  if (input.space && input.space !== "world" && input.space !== "edania")
    fail("INVALID_COORDINATE", "Geçersiz harita koordinat sistemi.");
  if (input.label.trim().length < 2 || input.label.trim().length > 60)
    fail("INVALID_POINT", "Nokta adı 2–60 karakter olmalı.");
  if (
    !Number.isFinite(input.nx) ||
    !Number.isFinite(input.ny) ||
    input.nx < 0 ||
    input.nx > 1 ||
    input.ny < 0 ||
    input.ny > 1
  )
    fail("INVALID_COORDINATE", "Koordinatlar 0 ile 1 arasında olmalı.");
  return nextState(state, "Harita noktası eklendi", (s) => {
    s.mapPoints.push({
      ...input,
      label: input.label.trim(),
      guildId: s.activeGuildId,
      id: Math.max(0, ...s.mapPoints.map((p) => p.id)) + 1,
    });
  });
}
function removeMapPointImpl(state: Workspace, id: number) {
  requireManager(state, "map.manage");
  const point = state.mapPoints.find((p) => p.id === id);
  if (!point || point.guildId !== state.activeGuildId)
    fail(
      "FORBIDDEN",
      "Yalnızca kendi guild’inizin noktalarını silebilirsiniz.",
    );
  return nextState(state, "Harita noktası silindi", (s) => {
    s.mapPoints = s.mapPoints.filter((p) => p.id !== id);
  });
}

export const renameAlliance = recorded("renameAlliance", renameAllianceImpl);
export const switchGuild = recorded("switchGuild", switchGuildImpl);
export const setScope = recorded("setScope", setScopeImpl);
export const createGuild = recorded("createGuild", createGuildImpl);
export const createAlliance = recorded("createAlliance", createAllianceImpl);
export const leaveAlliance = recorded("leaveAlliance", leaveAllianceImpl);
export const saveParty = recorded("saveParty", savePartyImpl);
export const removeParty = recorded("removeParty", removePartyImpl);
export const assignPlayer = recorded("assignPlayer", assignPlayerImpl);
export const setLeader = recorded("setLeader", setLeaderImpl);
export const selectCharacter = recorded("selectCharacter", selectCharacterImpl);
export const createWar = recorded("createWar", createWarImpl);
export const importMembers = recorded("importMembers", importMembersImpl);
export const registerPlayer = recorded("registerPlayer", registerPlayerImpl);
export const addMapPoint = recorded("addMapPoint", addMapPointImpl);
export const removeMapPoint = recorded("removeMapPoint", removeMapPointImpl);
