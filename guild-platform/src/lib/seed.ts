import type { Workspace, Player } from "./model";
export function seedWorkspace(): Workspace {
  const names = [
    "GreenFairyy",
    "RylesGrey",
    "Xiuu",
    "Mertovski",
    "PowérpuffGirls",
    "Hadji",
    "Genzo",
    "FashionBaby",
    "Çekmez",
    "TürkMilleti",
    "Raven",
    "Valen",
    "AshySlashy",
    "Lunara",
    "Kaira",
    "North",
    "RealRamsesGrey",
    "Frost",
  ];
  const classes = [
    "vahsi",
    "striker",
    "savasci",
    "shai",
    "avci",
    "savasci",
    "vahsi",
    "archer",
    "shai",
    "buyucu",
    "avci",
    "cadi",
    "striker",
    "shai",
    "avci",
    "vahsi",
    "savasci",
    "buyucu",
  ];
  const players: Player[] = names.map((name, i) => ({
    id: i < 10 ? `n${i + 1}` : `v${i - 9}`,
    guildId: i < 10 ? "nova" : "vanguard",
    name,
    classId: classes[i],
    spec: i === 2 ? "succession" : "awakening",
    ap: 295 + ((i * 3) % 23),
    dp: 398 + ((i * 7) % 35),
    alternatives:
      i === 1
        ? [{ classId: "savasci", spec: "succession" }]
        : i === 2
          ? [{ classId: "striker", spec: "awakening" }]
          : [],
    attendance: i === 17 ? null : 82 + ((i * 3) % 18),
    form: i === 17 ? null : 68 + ((i * 7) % 30),
    kills: i === 17 ? null : 12 + ((i * 3) % 22),
    deaths: i === 17 ? null : 3 + (i % 9),
    damage: i === 17 ? null : 1800000 + i * 143000,
  }));
  const state: Workspace = {
    schemaVersion: 1,
    revision: 0,
    actorId: "demo-furkan",
    activeGuildId: "nova",
    scope: "alliance",
    platformCodeUses: 0,
    guilds: [
      {
        id: "nova",
        name: "Zeta",
        tag: "ZETA",
        region: "EU",
        color: "#d6aa62",
        description: "Birlikte hazırlanır, birlikte savaşırız.",
      },
      {
        id: "vanguard",
        name: "Vanguard",
        tag: "VGD",
        region: "EU",
        color: "#7fa7d9",
        description: "Aynı cephede, aynı hedefte.",
      },
      {
        id: "umbra",
        name: "Umbra",
        tag: "UMB",
        region: "MENA",
        color: "#b69bd6",
        description: "Bağlantısız test guild'i; kullanıcı arayüzünde görünmez.",
      },
    ],
    memberships: [{ userId: "demo-furkan", guildId: "nova", role: "owner" }],
    alliances: [
      {
        id: "northern-oath",
        name: "Northern Oath",
        guildIds: ["nova", "vanguard"],
        ownerGuildId: "nova",
      },
    ],
    players,
    wars: [
      {
        id: "friday-node-war",
        title: "Cuma Node War",
        kind: "NODE_WAR",
        tier: "T1",
        date: "2026-12-04T18:00:00.000Z",
        ownerGuildId: "nova",
        allianceId: "northern-oath",
        capacity: 20,
        participantIds: players
          .filter((p) => !["n10", "v8"].includes(p.id))
          .map((p) => p.id),
        parties: [
          {
            id: "engage",
            guildId: "nova",
            name: "Engage",
            role: "ENGAGE",
            icon: "Swords",
            color: "#EF6464",
            description: "Ana gruba giriş aç; komutan çağrısıyla hareket et.",
            capacity: 5,
            playerIds: ["n1", "n2", "n3"],
            leaderId: "n3",
          },
          {
            id: "range",
            guildId: "vanguard",
            name: "Long Range",
            role: "LONG_RANGE",
            icon: "Crosshair",
            color: "#579CE4",
            description: "Arka hattan menzil baskısı kur.",
            capacity: 5,
            playerIds: ["v1", "v2", "v5"],
            leaderId: "v1",
          },
          {
            id: "support",
            guildId: "nova",
            name: "Support",
            role: "SUPPORT",
            icon: "HeartPulse",
            color: "#A78BFA",
            description: "İyileştirme ve güçlendirmeleri grubun üzerinde tut.",
            capacity: 5,
            playerIds: ["n4", "v4"],
            leaderId: "n4",
          },
        ],
        characters: {},
        notes:
          "20.40 hazırlık · Sarf malzemeleri ve karakter seçimlerini kontrol edin.",
      },
      {
        id: "sunday-training",
        title: "Pazar guild antrenmanı",
        kind: "EVENT",
        tier: "Serbest",
        date: "2026-12-06T18:00:00.000Z",
        ownerGuildId: "nova",
        allianceId: null,
        capacity: 15,
        participantIds: ["n1", "n2", "n3"],
        parties: [],
        characters: {},
        notes: "Yalnızca Zeta üyeleri.",
      },
      {
        id: "private-vanguard",
        title: "Vanguard özel toplantı",
        kind: "EVENT",
        tier: "Serbest",
        date: "2026-12-05T18:00:00.000Z",
        ownerGuildId: "vanguard",
        allianceId: null,
        capacity: 10,
        participantIds: ["v1"],
        parties: [],
        characters: {},
        notes: "Müttefik guild'in özel etkinliği listelenmemeli.",
      },
    ],
    audit: [],
    mapPoints: [],
  };
  const dates = [22, 24, 26, 28, 30];
  for (const [index, day] of dates.entries()) {
    const warId = `example-war-${day}`;
    state.wars.push({
      id: warId,
      title: `Node War ${day}/11`,
      kind: "NODE_WAR",
      tier: "T1",
      date: `2026-11-${day}T18:00:00.000Z`,
      ownerGuildId: "nova",
      allianceId: "northern-oath",
      capacity: 40,
      participantIds: players.map((p) => p.id),
      parties: [],
      characters: {},
      notes: "Demo",
      result: index % 2 === 0 ? "win" : "loss",
    });
    state.reports ??= [];
    for (const [i, p] of players.entries()) {
      if (p.damage === null) continue;
      state.reports.push({
        warId,
        playerId: p.id,
        damage: Math.round(p.damage * (0.16 + index * 0.02)),
        castleDamage: Math.round(p.damage * (0.65 + index * 0.1)),
        kills: 3 + ((i + index) % 7),
        deaths: 1 + ((i + index) % 5),
        attended: true,
      });
    }
  }
  return state;
}
