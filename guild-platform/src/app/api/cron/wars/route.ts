import { failure } from "../../../../lib/server/http";
import { triggerAutomation } from "../../../../lib/server/war-automation";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    return Response.json(await triggerAutomation(new URL(request.url).searchParams.get("guild") ?? "", token), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
