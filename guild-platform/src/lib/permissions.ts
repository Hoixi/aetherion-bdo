import type { Workspace } from "./model";
export const PERMISSIONS = {
  "war.manage": "Savaş oluşturma / düzenleme",
  "party.manage": "Parti ve oyuncu atamaları",
  "report.manage": "Hasar raporu aktarımı",
  "members.manage": "Üye içe aktarma",
  "announcements.manage": "Duyuru yönetimi",
  "applications.manage": "Başvuru değerlendirme",
  "map.manage": "Taktik haritasını düzenleme",
} as const;
export type Permission = keyof typeof PERMISSIONS;
export type GuildRole = {
  id: string;
  guildId: string;
  name: string;
  color: string;
  priority: number;
  discordRoleIds: string[];
  permissions: Permission[];
};
export function hasPermission(s: Workspace, permission: Permission) {
  if (s.scope === "ally") return false;
  const member = s.memberships.find(
    (m) => m.userId === s.actorId && m.guildId === s.activeGuildId,
  );
  if (!member) return false;
  if (member.role === "owner" || member.role === "commander") return true;
  const role = s.roles?.find(
    (r) => r.id === member.roleId && r.guildId === s.activeGuildId,
  );
  return role?.permissions.includes(permission) ?? false;
}
export function anyManagementPermission(s: Workspace) {
  return (Object.keys(PERMISSIONS) as Permission[]).some((permission) =>
    hasPermission(s, permission),
  );
}
export function canViewParties(s: Workspace) {
  // Allied scope is read-only; it must not revoke a manager's viewing access.
  return hasPermission({ ...s, scope: "mine" }, "party.manage");
}
