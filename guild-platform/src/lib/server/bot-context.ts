import { context, transaction, publicState, write } from "./store";
import { applyVerifiedDiscordRoles } from "../role-actions";
import { modules } from "../operations";
import { DomainError } from "../model";
export async function discordWorkspace(actor: string, server: string, guildTag?: string, verifiedRoles?: string[]) {
    return await transaction(async (raw) => {
        const memberships = raw.memberships.filter((m) => m.userId === actor);
        const candidates = memberships.filter((m) => {
            if (guildTag && !raw.guilds.some((g) => g.id === m.guildId && (g.tag.toLocaleLowerCase("tr") === guildTag.toLocaleLowerCase("tr") || g.id === guildTag)))
                return false;
            return modules(raw).integrations[m.guildId]?.serverId === server || raw.alliances.some((a) => a.guildIds.includes(m.guildId) && a.discord?.serverId === server);
        });
        if (candidates.length !== 1)
            throw new DomainError("FORBIDDEN", candidates.length ? "Birden fazla guild hesabın var; komutta guild etiketini belirt." : "Bu Discord sunucusuna bağlı guild üyeliğin yok. Önce siteye giriş yapıp üye davetini kullan.");
        const s = context(raw, actor, candidates[0].guildId);
        // Guild channels expose their own records; alliance channels expose shared scope.
        s.scope = raw.alliances.some((a) => a.guildIds.includes(s.activeGuildId) && a.discord?.serverId === server) ? "alliance" : "mine";
        if (verifiedRoles && modules(raw).integrations[s.activeGuildId]?.serverId === server) {
            const next = applyVerifiedDiscordRoles(s, actor, verifiedRoles);
            if (next !== s)
                await write(next);
            return publicState(next);
        }
        return publicState(s);
    });
}
