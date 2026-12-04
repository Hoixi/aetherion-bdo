import { db, isPostgres } from "../../../lib/server/database";
import { liveMode, authReady } from "../../../lib/server/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!liveMode()) return Response.json({ status: "ok", mode: "demo" }, { headers: { "Cache-Control": "no-store" } });
  try {
    await db().prepare("SELECT 1 AS ready").get();
    if (!authReady()) return Response.json({ status: "configuration_required" }, { status: 503 });
    return Response.json({ status: "ok", database: isPostgres() ? "postgresql" : "sqlite" }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ status: "database_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
