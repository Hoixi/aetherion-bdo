import { authReady, liveMode } from "../../../../lib/server/auth";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    {
      mode: liveMode() ? "live" : "demo",
      authReady: authReady(),
      botReady: !!process.env.DISCORD_BOT_TOKEN,
      clientId: process.env.DISCORD_CLIENT_ID ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
