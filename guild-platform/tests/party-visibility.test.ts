import { test } from "node:test";
import assert from "node:assert/strict";
import { seedWorkspace } from "../src/lib/seed";
import { canViewParties } from "../src/lib/permissions";
import { publicState } from "../src/lib/server/store";
import { renderShareImage } from "../src/lib/server/share-image";

test("members receive no party data and cannot render party images", async () => {
  const state = seedWorkspace();
  state.memberships.push({ userId: "reader", guildId: "nova", role: "member" });
  const member = { ...state, actorId: "reader" };
  assert.equal(canViewParties(member), false);
  const published = publicState(member);
  assert.ok(published.wars.length);
  assert.ok(published.wars.every((war) => war.parties.length === 0));
  assert.ok(state.wars.some((war) => war.parties.length > 0));
  assert.equal(published.audit.length, 0);
  await assert.rejects(renderShareImage(member, "party", "friday-node-war"), { code: "FORBIDDEN" });
  assert.equal(canViewParties({ ...member, scope: "ally" }), false);
});

test("party permission enables viewing; unrelated permissions do not", () => {
  const state = seedWorkspace();
  assert.equal(canViewParties(state), true);
  assert.equal(canViewParties({ ...state, scope: "ally" }), true);
  state.roles = [{ id: "custom", guildId: "nova", name: "Custom", color: "#EF6464", priority: 10, discordRoleIds: [], permissions: ["report.manage"] }];
  state.memberships.push({ userId: "reader", guildId: "nova", role: "member", roleId: "custom" });
  const member = { ...state, actorId: "reader" };
  assert.equal(canViewParties(member), false);
  state.roles[0].permissions = ["party.manage"];
  assert.equal(canViewParties(member), true);
  assert.ok(publicState(member).wars.some((war) => war.parties.length));
});
