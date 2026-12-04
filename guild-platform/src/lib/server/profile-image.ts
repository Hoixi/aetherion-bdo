import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { characterBanner } from "../class-banners";
import { getClassByID } from "../classes";
import { playerProfile } from "../player-views";
import type { Workspace } from "../model";
import { DomainError } from "../model";
import { escapeXml } from "./share-image";
import { projectRoot } from "./paths";
export async function renderProfileImage(s: Workspace, id: string) {
  const info = playerProfile(s, id);
  if (!info) throw new DomainError("FORBIDDEN", "Profil bu çalışma alanında görünür değil.");
  const p = info.player;
  const banner = characterBanner(p.classId, p.spec, true) || "/wallpapers/aetherion-03.webp";
  const background = await sharp(await readFile(join(projectRoot(), "public", banner))).resize(1200, 600, { fit: "cover", position: "centre" }).modulate({ brightness: 0.6 }).png().toBuffer();
  const text = (x: number, y: number, value: unknown, size = 24, color = "#fff") => `<text x="${x}" y="${y}" fill="${color}" font-family="Arial, sans-serif" font-size="${size}">${escapeXml(value)}</text>`;
  let svg = `<svg width="1200" height="600" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="shade"><stop stop-color="#080e17" stop-opacity=".95"/><stop offset="1" stop-color="#080e17" stop-opacity=".15"/></linearGradient></defs><rect width="1200" height="600" fill="url(#shade)"/>`;
  svg += text(48, 54, "Zeta / KARAKTER PROFİLİ", 18, "#DFB56F") + text(48, 140, p.name, 48) + text(48, 180, `${getClassByID(p.classId)?.name ?? p.classId} · ${p.spec} · ${s.guilds.find((g) => g.id === p.guildId)?.name}`, 20);
  for (const [index, [label, value]] of [["AP", p.ap], ["DP", p.dp], ["GS", p.ap + p.dp], ["KATILIM", info.wars.length]].entries()) {
    const x = 48 + index * 180;
    svg += `<rect x="${x}" y="235" width="160" height="100" rx="12" fill="#101722cc" stroke="#ffffff30"/>` + text(x + 16, 265, label, 15, "#bbc4d4") + text(x + 16, 310, value, 32, "#DFB56F");
  }
  svg += text(48, 405, `Toplam hasar: ${info.total("damage")?.toLocaleString("tr-TR") ?? "—"}`, 26) + text(48, 450, `Kale hasarı: ${info.total("castleDamage")?.toLocaleString("tr-TR") ?? "—"}`, 26) + text(48, 495, `K / Ö: ${info.total("kills") ?? "—"} / ${info.total("deaths") ?? "—"}`, 26) + text(48, 570, "Black Desert © Pearl Abyss · Zeta", 15, "#aab4c4") + "</svg>";
  return sharp(background).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
}
