import { prisma } from "@/lib/prisma";

/**
 * Savaş ↔ Discord "Zamanlanmış Etkinlik".
 *
 * Savaş açılınca duyurunun gittiği **her** Discord sunucusunda harici
 * (EXTERNAL) bir etkinlik oluşturulur; konum olarak sitedeki savaş sayfası
 * verilir. Kapsam kuralı duyuruyla aynı: ortak savaş → bütün klanların
 * sunucuları, klan içi savaş → yalnız ana klan. Tarih/başlık değişince
 * hepsi güncellenir, savaş silinince hepsi kaldırılır.
 *
 * Botun her sunucuda "Etkinlikleri Yönet" izni olmalı; yoksa o sunucu
 * atlanır (savaş yine açılır) ve sebebi `hatalar` içinde döner — çağıran
 * yer bunu loga/cron çıktısına yazsın, sessizce kaybolmasın.
 */

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const API = "https://discord.com/api/v10";
/** Node war ortalama bu kadar sürer; Discord bitiş zamanı ister */
const SURE_SAAT = 3;

type SavasBilgi = {
  id: number;
  title: string;
  date: Date;
  tier?: string | null;
  notes?: string | null;
  isAllyWar?: boolean;
  discordEventId?: string | null;
  discordEvents?: string | null;
};

export type EtkinlikKayit = { serverId: string; eventId: string };
export type EtkinlikSonuc = { kurulan: EtkinlikKayit[]; guncellenen: number; hatalar: string[] };

type Hedef = { isPrimary: boolean; serverId: string };

/** Duyurunun gittiği sunucular; ana klan başta (eski tek-sunucu alanı ona yazılıyor). */
async function hedefSunucular(isAllyWar: boolean): Promise<Hedef[]> {
  const guilds = await prisma.guild.findMany({ select: { isPrimary: true, discordServerId: true } });
  return guilds
    .filter((g) => (isAllyWar || g.isPrimary) && g.discordServerId)
    .map((g) => ({ isPrimary: g.isPrimary, serverId: g.discordServerId as string }))
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
}

/** Kayıtlı etkinlikler. Çok sunuculu alan eklenmeden önce açılmış savaşlar
 *  için eski tek alan ana sunucunun kaydı sayılıyor, bağ kopmasın. */
function kayitlar(w: SavasBilgi, hedefler: Hedef[]): EtkinlikKayit[] {
  let liste: EtkinlikKayit[] = [];
  try {
    const v: unknown = JSON.parse(w.discordEvents || "[]");
    if (Array.isArray(v)) {
      liste = v.filter(
        (x): x is EtkinlikKayit =>
          !!x && typeof x.serverId === "string" && typeof x.eventId === "string",
      );
    }
  } catch {
    /* bozuk JSON — yoksay */
  }
  const ana = hedefler.find((h) => h.isPrimary)?.serverId;
  if (w.discordEventId && ana && !liste.some((k) => k.serverId === ana)) {
    liste = [...liste, { serverId: ana, eventId: w.discordEventId }];
  }
  return liste;
}

function govde(w: SavasBilgi) {
  const site = process.env.NEXTAUTH_URL || "https://aetheri.online";
  const bas = new Date(w.date);
  const bit = new Date(bas.getTime() + SURE_SAAT * 3600_000);
  const aciklama = [w.tier ? `Kademe: ${w.tier}` : "", w.notes?.trim() || "", `Katılım: ${site}/savaslar/${w.id}`]
    .filter(Boolean).join("\n").slice(0, 1000);
  return {
    name: w.title.slice(0, 100),
    description: aciklama,
    scheduled_start_time: bas.toISOString(),
    scheduled_end_time: bit.toISOString(),
    privacy_level: 2,          // GUILD_ONLY
    entity_type: 3,            // EXTERNAL
    entity_metadata: { location: `${site}/savaslar/${w.id}` },
  };
}

type Yanit = { ok: boolean; veri: unknown; hata?: string };

async function istek(yol: string, method: string, body?: unknown): Promise<Yanit> {
  if (!BOT_TOKEN) return { ok: false, veri: null, hata: "DISCORD_BOT_TOKEN tanımlı değil" };
  const r = await fetch(`${API}${yol}`, {
    method,
    headers: { Authorization: `Bot ${BOT_TOKEN}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  }).catch((e: unknown) => (e instanceof Error ? e : new Error("ağ hatası")));
  if (r instanceof Error) {
    console.error(`[discord-events] ${method} ${yol} → ${r.message}`);
    return { ok: false, veri: null, hata: r.message };
  }
  if (!r.ok) {
    const govde = await r.text().catch(() => "");
    console.error(`[discord-events] ${method} ${yol} → ${r.status} ${govde}`);
    return { ok: false, veri: null, hata: `HTTP ${r.status} ${govde.slice(0, 200)}` };
  }
  return { ok: true, veri: r.status === 204 ? {} : await r.json().catch(() => null) };
}

async function yaz(warId: number, hepsi: EtkinlikKayit[], hedefler: Hedef[]) {
  const ana = hedefler.find((h) => h.isPrimary)?.serverId;
  await prisma.war.update({
    where: { id: warId },
    data: {
      discordEvents: JSON.stringify(hepsi),
      // Eski tek alan ana sunucunun etkinliğini göstermeye devam ediyor
      discordEventId: hepsi.find((k) => k.serverId === ana)?.eventId ?? null,
    },
  }).catch(() => {});
}

const bos = (): EtkinlikSonuc => ({ kurulan: [], guncellenen: 0, hatalar: [] });

/**
 * Eksik sunucularda etkinlik kurar, var olanları günceller, kapsam dışı
 * kalanları siler. Hem savaş açılışında hem düzenlemede aynı yol işliyor.
 */
async function esitle(w: SavasBilgi, guncelle: boolean): Promise<EtkinlikSonuc> {
  const sonuc = bos();
  const hedefler = await hedefSunucular(w.isAllyWar ?? true);
  if (hedefler.length === 0) {
    sonuc.hatalar.push("Discord sunucusu ayarlı klan yok");
    return sonuc;
  }
  const mevcut = kayitlar(w, hedefler);

  // Kapsam daraldıysa (ortak savaş → klan içi) o sunuculardaki etkinlik kalkar
  const kapsamDisi = mevcut.filter((k) => !hedefler.some((h) => h.serverId === k.serverId));
  for (const k of kapsamDisi) {
    await istek(`/guilds/${k.serverId}/scheduled-events/${k.eventId}`, "DELETE");
  }

  // Geçmiş tarihli savaşı Discord ne kabul ne de düzenler
  if (new Date(w.date).getTime() < Date.now()) {
    sonuc.hatalar.push("savaş geçmişte kaldı, Discord etkinliği kabul etmiyor");
    if (kapsamDisi.length > 0) {
      await yaz(w.id, mevcut.filter((k) => !kapsamDisi.includes(k)), hedefler);
    }
    return sonuc;
  }

  const kalan: EtkinlikKayit[] = [];
  for (const h of hedefler) {
    const k = mevcut.find((x) => x.serverId === h.serverId);
    if (k) {
      if (!guncelle) { kalan.push(k); continue; }
      const r = await istek(`/guilds/${h.serverId}/scheduled-events/${k.eventId}`, "PATCH", govde(w));
      if (r.ok) { kalan.push(k); sonuc.guncellenen++; continue; }
      // Discord tarafında silinmiş olabilir — yeniden kurmayı dene
    }
    const r = await istek(`/guilds/${h.serverId}/scheduled-events`, "POST", govde(w));
    const id = (r.veri as { id?: string } | null)?.id;
    if (!r.ok || !id) {
      sonuc.hatalar.push(`${h.serverId}: ${r.hata ?? "etkinlik kimliği dönmedi"}`);
      continue;
    }
    const yeni = { serverId: h.serverId, eventId: id };
    kalan.push(yeni);
    sonuc.kurulan.push(yeni);
  }

  await yaz(w.id, kalan, hedefler);
  return sonuc;
}

/** Savaş açılışında: kapsamdaki her sunucuda etkinlik kurar. */
export async function etkinlikOlustur(w: SavasBilgi): Promise<EtkinlikSonuc> {
  return esitle(w, false);
}

/** Savaş düzenlenince: var olanları günceller, eksikleri kurar. */
export async function etkinlikGuncelle(w: SavasBilgi): Promise<EtkinlikSonuc> {
  return esitle(w, true);
}

/** Savaş silinince: bütün sunuculardaki etkinlikleri kaldırır. */
export async function etkinlikSil(w: Pick<SavasBilgi, "discordEventId" | "discordEvents"> | null | undefined) {
  if (!w) return;
  const hedefler = await hedefSunucular(true);
  for (const k of kayitlar({ id: 0, title: "", date: new Date(), ...w }, hedefler)) {
    await istek(`/guilds/${k.serverId}/scheduled-events/${k.eventId}`, "DELETE");
  }
}

/** Cron/log çıktısı için tek satırlık özet. */
export function etkinlikOzet(s: EtkinlikSonuc): string {
  const p = [`${s.kurulan.length} kuruldu`];
  if (s.guncellenen) p.push(`${s.guncellenen} güncellendi`);
  if (s.hatalar.length) p.push(`hata: ${s.hatalar.join("; ")}`);
  return p.join(", ");
}
