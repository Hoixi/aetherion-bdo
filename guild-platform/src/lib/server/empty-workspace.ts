import type { Workspace } from "../model";
export function emptyWorkspace(): Workspace {
  return { schemaVersion: 1, revision: 0, actorId: "", activeGuildId: "", scope: "mine", guilds: [], memberships: [], alliances: [], players: [], wars: [], platformCodeUses: 0, audit: [], mapPoints: [] };
}
