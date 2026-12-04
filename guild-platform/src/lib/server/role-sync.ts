import { readWorkspace, synchronizeVerifiedRole } from "./store";
import { discord } from "./discord";
import { modules } from "../operations";
export async function refreshActorRole(actor: string, guild?: string) {
    const s = await readWorkspace(actor, guild), member = s.memberships.find((m) => m.guildId === s.activeGuildId && m.userId === actor);
    if (!member ||
        member.role === "owner" ||
        member.roleSource === "manual" ||
        (member.role === "commander" && member.roleSource !== "discord"))
        return;
    const config = modules(s).integrations[s.activeGuildId];
    const hasMappings = s.roles?.some((r) => r.guildId === s.activeGuildId && r.discordRoleIds.length);
    if (!config || !process.env.DISCORD_BOT_TOKEN || !hasMappings) {
        if (member.roleSource === "discord")
            await synchronizeVerifiedRole(actor, s.activeGuildId, []);
        return;
    }
    try {
        const verified = await discord<{
            roles: string[];
        }>(`/guilds/${config.serverId}/members/${actor}`);
        await synchronizeVerifiedRole(actor, s.activeGuildId, verified.roles);
    }
    catch {
        if (member.roleSource === "discord")
            await synchronizeVerifiedRole(actor, s.activeGuildId, []);
    }
}
