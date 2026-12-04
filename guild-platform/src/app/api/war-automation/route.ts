import { actor, body, failure, sameOrigin } from "../../../lib/server/http";
import { readAutomation, saveAutomation } from "../../../lib/server/war-automation";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try { return Response.json(await readAutomation(await actor(), new URL(request.url).searchParams.get("guild") ?? ""), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    return Response.json(await saveAutomation(await actor(), new URL(request.url).searchParams.get("guild") ?? "", await body(request)), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
