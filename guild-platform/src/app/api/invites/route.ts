import { actor, body, failure, sameOrigin } from "../../../lib/server/http";
import { transaction, context, issueCode, limit, } from "../../../lib/server/store";
import { membership, DomainError } from "../../../lib/model";
import { z } from "zod";
export async function POST(request: Request) {
    try {
        sameOrigin(request);
        const id = await actor();
        await limit("invite:" + id, 5);
        const input = z
            .object({ guild: z.string(), kind: z.enum(["member", "alliance"]) })
            .parse(await body(request));
        const code = await transaction(async (s) => {
            context(s, id, input.guild);
            if (membership(s)?.role !== "owner")
                throw new DomainError("FORBIDDEN", "Guild sahibi yetkisi gerekli.");
            return await issueCode(input.kind, input.guild);
        });
        return Response.json({ code, expiresInDays: 7 });
    }
    catch (e) {
        return failure(e);
    }
}
