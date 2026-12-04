import { actor, sameOrigin, body, failure } from "../../../../lib/server/http";
import { readWorkspace } from "../../../../lib/server/store";
import { membership, allianceOf, DomainError } from "../../../../lib/model";
import { modules } from "../../../../lib/operations";
import { discord, verifyServer } from "../../../../lib/server/discord";
import { COMMANDS } from "../../../../lib/discord-commands";
export async function POST(request: Request) {
    try {
        sameOrigin(request);
        const actorId = await actor(), input = await body(request), state = await readWorkspace(actorId, input.guild);
        if (membership(state)?.role !== "owner")
            throw new DomainError("FORBIDDEN", "Guild sahibi yetkisi gerekli.");
        const server = input.target === "alliance" ? allianceOf(state)?.discord?.serverId : modules(state).integrations[state.activeGuildId]?.serverId;
        if (!server || !process.env.DISCORD_CLIENT_ID)
            throw new DomainError("INVALID_CONFIG", "Önce Discord bağlantısını ayarla.");
        await verifyServer(server, actorId);
        const commands = await discord<unknown[]>(`/applications/${process.env.DISCORD_CLIENT_ID}/guilds/${server}/commands`, { method: "PUT", body: JSON.stringify(COMMANDS) });
        return Response.json({ registered: commands.length });
    }
    catch (e) {
        return failure(e);
    }
}
