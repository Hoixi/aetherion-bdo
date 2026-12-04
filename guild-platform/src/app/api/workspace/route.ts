import { actor, body, failure, sameOrigin } from "../../../lib/server/http";
import { readWorkspace, applyCommand, joinGuild, limit, } from "../../../lib/server/store";
import { DomainError } from "../../../lib/model";
import { z } from "zod";
import { refreshActorRole } from "../../../lib/server/role-sync";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
    try {
        const id = await actor();
        await refreshActorRole(id, new URL(request.url).searchParams.get("guild") ?? undefined);
        return Response.json(await readWorkspace(id, new URL(request.url).searchParams.get("guild") ?? undefined, z
            .enum(["mine", "ally", "alliance"])
            .optional()
            .parse(new URL(request.url).searchParams.get("scope") ?? undefined)), { headers: { "Cache-Control": "no-store" } });
    }
    catch (e) {
        return failure(e);
    }
}
export async function POST(request: Request) {
    try {
        sameOrigin(request);
        const id = await actor();
        await limit("command:" + id);
        const input = z
            .object({
            guild: z.string().optional(),
            scope: z.enum(["mine", "ally", "alliance"]).default("mine"),
            name: z.string(),
            args: z.array(z.unknown()).max(5),
        })
            .parse(await body(request));
        await refreshActorRole(id, input.guild);
        if (["saveIntegration", "saveAllianceIntegration"].includes(input.name))
            throw new DomainError("FORBIDDEN", "Discord bağlantısını doğrulanan ayar ekranından kaydet.");
        const result = input.name === "joinGuild"
            ? await joinGuild(id, z.string().min(8).max(100).parse(input.args[0])) : await applyCommand(id, input.guild, input.scope, input.name, input.args);
        return Response.json(result, { headers: { "Cache-Control": "no-store" } });
    }
    catch (e) {
        return failure(e);
    }
}
