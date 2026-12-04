import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { projectRoot } from "../../../lib/server/paths";
export const dynamic = "force-dynamic";
export async function GET() {
  const files = await readdir(join(projectRoot(), "public/wallpapers")).catch(() => []);
  return Response.json({ files: files.filter((f) => /\.(webp|jpe?g|png|avif)$/i.test(f)).sort().map((f) => `/wallpapers/${encodeURIComponent(f)}`) }, { headers: { "Cache-Control": "no-store" } });
}
