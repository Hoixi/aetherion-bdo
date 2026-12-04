import { DomainError } from "../model";
const api = "https://discord.com/api/v10";
export async function uploadImage(
  channelId: string,
  png: Buffer,
  title: string,
) {
  if (png.length > 8 * 1024 * 1024)
    throw new DomainError("IMAGE_TOO_LARGE", "Görsel 8 MB sınırını aşıyor.");
  const form = new FormData();
  form.set(
    "payload_json",
    JSON.stringify({
      content: title,
      allowed_mentions: { parse: [] },
      attachments: [{ id: 0, filename: "nodebase.png" }],
    }),
  );
  form.set(
    "files[0]",
    new Blob([new Uint8Array(png)], { type: "image/png" }),
    "nodebase.png",
  );
  const r = await fetch(`${api}/channels/${channelId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok)
    throw new DomainError(
      r.status === 429 ? "RATE_LIMIT" : r.status === 404 ? "NOT_FOUND" : "DISCORD_ERROR",
      "Görsel gönderilemedi. Botun Dosya Ekle ve Mesaj Gönder izinlerini kontrol et.",
    );
  return r.json() as Promise<{ id: string }>;
}
export async function discord<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (!process.env.DISCORD_BOT_TOKEN)
    throw new DomainError("UNAVAILABLE", "Yeni bot henüz bağlanmadı.");
  const r = await fetch(api + path, {
    ...init,
    headers: {
      Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok)
    throw new DomainError(
      r.status === 429 ? "RATE_LIMIT" : r.status === 404 ? "NOT_FOUND" : "DISCORD_ERROR",
      r.status === 403
        ? "Botun sunucu veya kanal yetkisi eksik."
        : r.status === 404
          ? "Sunucu veya kanal bulunamadı."
          : "Discord isteği tamamlanamadı.",
    );
  if (r.status === 204) return undefined as T;
  return r.json() as Promise<T>;
}
export async function verifyServer(serverId: string, actorId: string) {
  const member = await discord<{ roles: string[] }>(
    `/guilds/${serverId}/members/${actorId}`,
  );
  const guild = await discord<{ owner_id: string; name: string }>(
    `/guilds/${serverId}`,
  );
  if (guild.owner_id !== actorId) {
    const roles = await discord<Array<{ id: string; permissions: string }>>(
      `/guilds/${serverId}/roles`,
    );
    const permissions = roles
      .filter((r) => member.roles.includes(r.id) || r.id === serverId)
      .reduce((p, r) => p | BigInt(r.permissions), BigInt(0));
    if (
      (permissions & BigInt(8)) === BigInt(0) &&
      (permissions & BigInt(32)) === BigInt(0)
    )
      throw new DomainError(
        "FORBIDDEN",
        "Bu Discord sunucusunda Sunucuyu Yönet yetkin olmalı.",
      );
  }
  return guild;
}
