import { actor, failure } from "../../../lib/server/http";
import { transaction, context } from "../../../lib/server/store";
import { membership, DomainError } from "../../../lib/model";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
    try {
        const id = await actor(), guild = new URL(request.url).searchParams.get("guild") ?? undefined;
        const members = await transaction((s) => {
            context(s, id, guild);
            if (membership(s)?.role !== "owner")
                throw new DomainError("FORBIDDEN", "Rol atamalarını yalnızca guild sahibi görebilir.");
            return s.memberships
                .filter((m) => m.guildId === s.activeGuildId)
                .map((m) => ({
                ...m,
                name: s.players.find((p) => p.id === `discord:${m.userId}:${m.guildId}`)
                    ?.name ?? m.userId,
            }));
        });
        return Response.json({ members }, { headers: { "Cache-Control": "no-store" } });
    }
    catch (e) {
        return failure(e);
    }
}
