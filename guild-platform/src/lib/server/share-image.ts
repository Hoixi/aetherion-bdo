import sharp from "sharp";
import { projectRoot } from "./paths";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ranking } from "../reports";
import { getPortraitUrl, getClassByID } from "../classes";
import { partyIconSvg } from "../party-icon-svg";
import { partyColor, roleLabel } from "../party-options";
import {
  getWar,
  DomainError,
  myGuild,
  allianceOf,
  selectedGuildIds,
  type Workspace,
} from "../model";
import { canViewParties } from "../permissions";
export const escapeXml = (value: unknown) =>
  String(value ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[c]!,
  );
const short = (value: string, max = 36) => [...value].slice(0, max).join("");
const n = (value: number) =>
  new Intl.NumberFormat("tr-TR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
const asset = (file: string) =>
  join(projectRoot(), "public", file.replace(/^\//, ""));
const text = (
  x: number,
  y: number,
  value: unknown,
  size = 20,
  fill = "#eeeff5",
  weight = 400,
) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-family="Arial, DejaVu Sans, sans-serif" font-size="${size}" font-weight="${weight}">${escapeXml(value)}</text>`;
const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill = "#141920",
  stroke = "#ffffff20",
  radius = 16,
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}"/>`;
async function portrait(file: string, width: number, height: number) {
  if (!file) return "";
  try {
    const bytes = await sharp(await readFile(asset(file)))
      .resize(width, height, {
        fit: "contain",
        position: "bottom",
        background: "#00000000",
      })
      .png()
      .toBuffer();
    return `data:image/png;base64,${bytes.toString("base64")}`;
  } catch {
    return "";
  }
}
export async function renderShareImage(
  s: Workspace,
  kind: "ranking" | "party",
  warId?: string,
) {
  if (kind === "party" && !canViewParties(s))
    throw new DomainError("FORBIDDEN", "Parti görsellerini yalnızca parti yetkilileri açabilir.");
  const width = 1440;
  const ranked = ranking(s);
  const war = kind === "party" ? getWar(s, warId ?? "") : null;
  const parties =
    war?.parties.filter(
      (p) => s.scope === "alliance" || selectedGuildIds(s).includes(p.guildId),
    ) ?? [];
  const pageParties = parties.slice(0, 24);
  const rowHeight =
    170 + Math.max(5, ...pageParties.map((p) => p.playerIds.length)) * 25;
  const height =
    kind === "ranking"
      ? Math.max(850, 650 + Math.min(ranked.rows.length, 20) * 54)
      : Math.max(760, 240 + Math.ceil(pageParties.length / 3) * rowHeight);
  const background = await sharp(
    await readFile(asset("/wallpapers/aetherion-04.webp")),
  )
    .resize(width, height, { fit: "cover", position: "centre" })
    .blur(15)
    .modulate({ brightness: 0.42, saturation: 0.65 })
    .toBuffer();
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}"><defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11151a" stop-opacity=".08"/><stop offset=".5" stop-color="#0b0f15" stop-opacity=".35"/><stop offset="1" stop-color="#080b10" stop-opacity=".98"/></linearGradient></defs><rect width="100%" height="100%" fill="#080d16" opacity=".28"/>`;
  const title =
    kind === "ranking" ? "SON 5 SAVAŞ · HASAR SIRALAMASI" : war!.title;
  svg +=
    text(48, 52, "Zeta / GUILD OPERATIONS", 13, "#dfb56f", 600) +
    text(48, 105, short(title, 65), 36, "#fff", 700) +
    text(
      48,
      139,
      `${allianceOf(s)?.name ?? myGuild(s)?.name ?? "Guild"} · ${kind === "ranking" ? `${ranked.wars.length} raporlu savaş · toplam hasar` : "PARTİ DÜZENİ"}`,
      16,
      "#c8cdd6",
    );
  if (kind === "ranking") {
    const top = ranked.rows.slice(0, 3);
    const order = [top[1], top[0], top[2]];
    for (const [col, row] of order.entries()) {
      if (!row) continue;
      const rank = ranked.rows.indexOf(row) + 1,
        x = 48 + col * 452,
        y = rank === 1 ? 175 : 210,
        h = rank === 1 ? 360 : 325,
        w = 440,
        color = rank === 1 ? "#dfb56f" : rank === 2 ? "#bcc8db" : "#c89369";
      svg += rect(x, y, w, h, "#151924bb", color);
      const pic = await portrait(
        getPortraitUrl(row.player.classId, row.player.spec),
        w,
        h,
      );
      if (pic)
        svg += `<image x="${x}" y="${y}" width="${w}" height="${h}" href="${pic}"/>`;
      svg +=
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="url(#shade)"/>` +
        text(x + 22, y + 65, rank, 64, color, 400) +
        text(x + 23, y + h - 125, short(row.player.name, 24), 27, "#fff", 700) +
        text(
          x + 23,
          y + h - 97,
          `${getClassByID(row.player.classId)?.name ?? row.player.classId} · ${row.player.spec === "succession" ? "Succession" : "Awakening"}`,
          14,
          "#c3cad6",
        ) +
        text(x + 23, y + h - 48, n(row.damage), 40, color, 700) +
        text(
          x + 23,
          y + h - 20,
          `${row.reports} savaş · ${row.kills}/${row.deaths} K/Ö · GS ${row.player.ap + row.player.dp}`,
          13,
          "#b8c1d1",
        );
    }
    svg +=
      text(68, 592, "#", 12, "#aeb8c8") +
      text(120, 592, "OYUNCU", 12, "#aeb8c8") +
      text(700, 592, "TOPLAM HASAR", 12, "#aeb8c8") +
      text(1120, 592, "KALE HASARI", 12, "#aeb8c8") +
      text(1320, 592, "K / Ö", 12, "#aeb8c8");
    for (const [index, row] of ranked.rows.slice(0, 20).entries()) {
      const y = 610 + index * 54;
      svg +=
        rect(48, y, 1344, 48, "#101720c9", "#ffffff0c", 7) +
        text(
          70,
          y + 31,
          index + 1,
          19,
          index < 3 ? "#dfb56f" : "#d7dce4",
          600,
        ) +
        text(120, y + 31, short(row.player.name), 18, "#f4f5f7", 600) +
        rect(700, y + 23, 350, 5, "#ffffff10", "none", 2) +
        rect(
          700,
          y + 23,
          Math.max(1, (row.damage / (ranked.rows[0]?.damage || 1)) * 350),
          5,
          "#87a5ed",
          "none",
          2,
        ) +
        text(1060, y + 32, n(row.damage), 17, "#c3d3fb", 600) +
        text(1200, y + 32, n(row.castleDamage), 16, "#d3d9e5") +
        text(1320, y + 32, `${row.kills}/${row.deaths}`, 15, "#d3d9e5");
    }
    if (!ranked.rows.length)
      svg += text(48, 250, "Henüz savaş raporu yok.", 28);
  } else {
    for (const [index, p] of pageParties.entries()) {
      const x = 48 + (index % 3) * 452,
        y = 180 + Math.floor(index / 3) * rowHeight,
        color = partyColor(p);
      svg +=
        rect(x, y, 440, rowHeight - 20, "#111720dd", `${color}88`) +
        rect(x + 18, y + 18, 46, 46, `${color}22`, `${color}77`, 12);
      const icon = Buffer.from(partyIconSvg(p.icon, color)).toString("base64");
      svg +=
        `<image x="${x + 28}" y="${y + 28}" width="26" height="26" href="data:image/svg+xml;base64,${icon}"/>` +
        text(x + 79, y + 39, short(p.name, 28), 22, "#fff", 600) +
        text(
          x + 79,
          y + 60,
          `${roleLabel(p.role)} · ${p.playerIds.length}/${p.capacity}`,
          13,
          "#b7c0cf",
        ) +
        text(x + 20, y + 94, short(p.description, 50), 12, "#aeb9c9");
      for (const [memberIndex, id] of p.playerIds.slice(0, 20).entries()) {
        const player = s.players.find((p) => p.id === id);
        const line = y + 128 + memberIndex * 24;
        svg +=
          text(x + 20, line, memberIndex + 1, 12, "#8d9bad") +
          text(
            x + 46,
            line,
            short(player?.name ?? "Oyuncu", 28),
            15,
            p.leaderId === id ? color : "#eef1f7",
            p.leaderId === id ? 600 : 400,
          ) +
          text(
            x + 345,
            line,
            player ? `${player.ap}/${player.dp}` : "",
            12,
            "#97a5ba",
          );
      }
      if (!p.playerIds.length)
        svg += text(
          x + 20,
          y + 140,
          "Oyuncu ataması bekleniyor",
          14,
          "#8494a9",
        );
    }
    if (!pageParties.length)
      svg += text(48, 250, "Henüz parti oluşturulmadı.", 28);
    if (parties.length > 24)
      svg += text(
        48,
        height - 62,
        `İlk 24 parti gösterildi. Tam kadro platformda (${parties.length} parti).`,
        13,
        "#adb9cb",
      );
  }
  svg +=
    text(
      48,
      height - 25,
      `Zeta · ${process.env.NODEBASE_MODE === "live" ? "Guild operasyonları" : "ÖRNEK VERİ"} · Black Desert © Pearl Abyss`,
      12,
      "#a9b3c2",
    ) +
    text(
      1110,
      height - 25,
      "nodebase / savaş birlikte kazanılır",
      11,
      "#a9b3c2",
    ) +
    "</svg>";
  return sharp(background)
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toBuffer();
}
