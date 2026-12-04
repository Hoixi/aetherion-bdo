import { z } from "zod";
import { actor, body, failure, sameOrigin } from "../../../lib/server/http";
import { readWorkspace, limit } from "../../../lib/server/store";
import { liveMode } from "../../../lib/server/auth";
import { isWorkspace, DomainError, type Workspace } from "../../../lib/model";
import { seedWorkspace } from "../../../lib/seed";
import { renderShareImage } from "../../../lib/server/share-image";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
    try {
        sameOrigin(request);
        const input = z
            .object({
            kind: z.enum(["ranking", "party"]),
            warId: z.string().optional(),
            guild: z.string().optional(),
            scope: z.enum(["mine", "ally", "alliance"]).default("mine"),
            snapshot: z.unknown().optional(),
        })
            .parse(await body(request));
        let state: Workspace;
        if (liveMode()) {
            const id = await actor();
            await limit("image:" + id, 8);
            state = await readWorkspace(id, input.guild);
            state.scope = input.scope;
        }
        else {
            state =
                input.snapshot && isWorkspace(input.snapshot)
                    ? input.snapshot
                    : seedWorkspace();
            if (state.players.length > 100 ||
                state.wars.length > 40 ||
                state.wars.some((w) => w.parties.length > 100 ||
                    w.parties.some((p) => p.playerIds.length > 20)))
                throw new DomainError("INVALID_INPUT", "Görsel kapsamı çok büyük.");
        }
        const png = await renderShareImage(state, input.kind, input.warId);
        return new Response(new Uint8Array(png), {
            headers: {
                "Content-Type": "image/png",
                "Cache-Control": "no-store",
                "Content-Disposition": `inline; filename="nodebase-${input.kind}.png"`,
            },
        });
    }
    catch (e) {
        return failure(e);
    }
}
