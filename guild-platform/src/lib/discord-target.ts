import { allianceOf, type Workspace, type War } from "./model";
import { modules } from "./operations";
export function notificationTarget(s: Workspace, war?: War | null) {
  const alliance = allianceOf(s);
  if (alliance?.discord && (war ? war.allianceId === alliance.id : s.scope === "alliance"))
    return { ...alliance.discord, key: `alliance:${alliance.id}` };
  const config = modules(s).integrations[war?.ownerGuildId ?? s.activeGuildId];
  return config ? { ...config, key: `guild:${war?.ownerGuildId ?? s.activeGuildId}` } : null;
}
