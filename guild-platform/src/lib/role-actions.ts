import { z } from "zod";
import { membership, nextState, DomainError, type Workspace } from "./model";
import { PERMISSIONS, type Permission } from "./permissions";
import { recorded } from "./command";
export const guildRoleSchema = z.object({
  name: z.string().trim().min(2).max(40),
  color: z.string().regex(/^#[a-f0-9]{6}$/i),
  priority: z.number().int().min(0).max(100),
  discordRoleIds: z.array(z.string().regex(/^\d{17,20}$/)).max(20),
  permissions: z
    .array(z.enum(Object.keys(PERMISSIONS) as [Permission, ...Permission[]]))
    .max(7),
});
function requireOwner(s: Workspace) {
  if (membership(s)?.role !== "owner" || s.scope === "ally")
    throw new DomainError(
      "FORBIDDEN",
      "Rolleri yalnızca guild sahibi yönetebilir.",
    );
}
function saveGuildRoleImpl(
  s: Workspace,
  input: z.infer<typeof guildRoleSchema>,
  id?: string,
) {
  requireOwner(s);
  const role = guildRoleSchema.parse(input);
  if (id && !s.roles?.some((r) => r.id === id && r.guildId === s.activeGuildId))
    throw new DomainError("ROLE_NOT_FOUND", "Rol bulunamadı.");
  if (
    s.roles?.some(
      (r) =>
        r.guildId === s.activeGuildId &&
        r.id !== id &&
        r.name.toLocaleLowerCase("tr") === role.name.toLocaleLowerCase("tr"),
    )
  )
    throw new DomainError("ROLE_EXISTS", "Bu rol adı zaten kullanılıyor.");
  return nextState(s, "Guild rolü kaydedildi", (d) => {
    d.roles ??= [];
    const data = {
      ...role,
      permissions: [...new Set(role.permissions)],
      discordRoleIds: [...new Set(role.discordRoleIds)],
      id: id ?? crypto.randomUUID(),
      guildId: s.activeGuildId,
    };
    if (id)
      Object.assign(
        d.roles.find((r) => r.id === id && r.guildId === s.activeGuildId)!,
        data,
      );
    else d.roles.push(data);
  });
}
function deleteGuildRoleImpl(s: Workspace, id: string) {
  requireOwner(s);
  if (!s.roles?.some((r) => r.id === id && r.guildId === s.activeGuildId))
    throw new DomainError("ROLE_NOT_FOUND", "Rol bulunamadı.");
  return nextState(s, "Guild rolü silindi", (d) => {
    d.roles = d.roles!.filter((r) => r.id !== id);
    for (const m of d.memberships)
      if (m.guildId === s.activeGuildId && m.roleId === id) {
        delete m.roleId;
        m.role = "member";
        m.roleSource = "manual";
      }
  });
}
export const roleAssignmentSchema = z.object({
  role: z.enum(["member", "commander"]),
  roleId: z.string().optional(),
});
function assignGuildRoleImpl(
  s: Workspace,
  userId: string,
  input: z.infer<typeof roleAssignmentSchema>,
) {
  requireOwner(s);
  const v = roleAssignmentSchema.parse(input);
  const member = s.memberships.find(
    (m) => m.userId === userId && m.guildId === s.activeGuildId,
  );
  if (!member || member.role === "owner")
    throw new DomainError(
      "FORBIDDEN",
      "Guild sahibinin rolü değiştirilemez; hedef bu guild’in üyesi olmalı.",
    );
  if (
    v.roleId &&
    !s.roles?.some((r) => r.id === v.roleId && r.guildId === s.activeGuildId)
  )
    throw new DomainError("ROLE_NOT_FOUND", "Bu guild’e ait bir rol seç.");
  return nextState(s, "Üye rolü değiştirildi", (d) => {
    const target = d.memberships.find(
      (m) => m.userId === userId && m.guildId === s.activeGuildId,
    )!;
    target.role = v.roleId ? "member" : v.role;
    target.roleId = v.roleId;
    target.roleSource = "manual";
  });
}
export const saveGuildRole = recorded("saveGuildRole", saveGuildRoleImpl);
export const deleteGuildRole = recorded("deleteGuildRole", deleteGuildRoleImpl);
export const assignGuildRole = recorded("assignGuildRole", assignGuildRoleImpl);
export function applyVerifiedDiscordRoles(
  s: Workspace,
  userId: string,
  discordRoles: string[],
) {
  const member = s.memberships.find(
    (m) => m.guildId === s.activeGuildId && m.userId === userId,
  );
  if (
    !member ||
    member.role === "owner" ||
    member.roleSource === "manual" ||
    (member.role === "commander" && member.roleSource !== "discord")
  )
    return s;
  const role = s.roles
    ?.filter(
      (r) =>
        r.guildId === s.activeGuildId &&
        r.discordRoleIds.some((id) => discordRoles.includes(id)),
    )
    .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))[0];
  if (member.roleId === role?.id && member.roleSource === "discord") return s;
  if (!role && member.roleSource !== "discord") return s;
  return nextState(s, "Discord rol eşlemesi güncellendi", (d) => {
    const target = d.memberships.find(
      (m) => m.userId === userId && m.guildId === s.activeGuildId,
    )!;
    target.role = "member";
    target.roleId = role?.id;
    target.roleSource = "discord";
  });
}
