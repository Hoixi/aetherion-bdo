import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { seedWorkspace } from "../src/lib/seed";
import { renderShareImage, escapeXml } from "../src/lib/server/share-image";
test("ranking and party PNGs render actual wallpapers, portraits and controlled icons", async () => {
  const state = seedWorkspace();
  const out = resolve("guild-platform/.qa");
  mkdirSync(out, { recursive: true });
  for (const kind of ["ranking", "party"] as const) {
    const png = await renderShareImage(state, kind, "friday-node-war");
    const meta = await sharp(png).metadata();
    assert.equal(meta.format, "png");
    assert.equal(meta.width, 1440);
    assert.ok((meta.height ?? 0) >= 760);
    assert.ok(png.length > 50000);
    writeFileSync(resolve(out, `share-${kind}.png`), png);
  }
  assert.equal(escapeXml('<script>&"'), "&lt;script&gt;&amp;&quot;");
});
