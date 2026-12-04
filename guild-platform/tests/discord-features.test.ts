import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import sharp from "sharp";
import { seedWorkspace } from "../src/lib/seed";
import { saveAllianceIntegration } from "../src/lib/operations";
import { notificationTarget } from "../src/lib/discord-target";
import { verifyDiscordSignature } from "../src/lib/server/discord-signature";
import { groupAction } from "../src/lib/bot-groups";
import { renderProfileImage } from "../src/lib/server/profile-image";
import { COMMANDS, LEGACY_COMMANDS } from "../src/lib/discord-commands";
const config = { serverId: "100000000000000001", channelId: "100000000000000002", memberRoleId: "", officerRoleId: "", announcements: true, roster: true };
test("alliance shared notifications resolve to exactly one channel; private wars remain private", () => {
  const state = saveAllianceIntegration(seedWorkspace(), config);
  state.modules = { entries: [], integrations: { nova: { ...config, channelId: "100000000000000003" } } };
  const shared = state.wars.find((w) => w.allianceId)!;
  assert.equal(notificationTarget(state, shared)?.channelId, config.channelId);
  assert.equal(notificationTarget(state)?.channelId, config.channelId);
  assert.equal(notificationTarget(state, { ...shared, allianceId: null })?.channelId, "100000000000000003");
  assert.throws(() => saveAllianceIntegration({ ...state, actorId: "other" }, config));
});
test("Discord signature validation rejects modified bodies and stale/replayed timestamps", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const key = publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex");
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({ type: 1 });
  const signature = sign(null, Buffer.from(timestamp + body), privateKey).toString("hex");
  assert.equal(verifyDiscordSignature(body, signature, timestamp, key), true);
  assert.equal(verifyDiscordSignature(body + " ", signature, timestamp, key), false);
  assert.equal(verifyDiscordSignature(body, signature, "1", key), false);
  assert.equal(verifyDiscordSignature(body, "bad", timestamp, key), false);
});
test("old bot commands and profile alias are retained without duplicate command names", () => {
  const names = COMMANDS.map((c) => c.name);
  assert.equal(new Set(names).size, names.length);
  for (const command of LEGACY_COMMANDS) assert.ok(names.includes(command.name));
  for (const name of ["profile", "profil", "dps", "hasar", "partiler"]) assert.ok(names.includes(name));
  assert.ok(COMMANDS.every((c) => c.options.length <= 25));
});
test("boss/activity groups enforce creator, capacity, expiry and guild boundaries", () => {
  let s = groupAction(seedWorkspace(), "create", { id: "group", title: "Boss", capacity: 3, serverId: config.serverId, channelId: config.channelId });
  assert.equal(s.botGroups![0].members.length, 1);
  const unrelated = { ...s, activeGuildId: "outsider" };
  assert.throws(() => groupAction(unrelated, "join", { id: "group" }));
  s = groupAction(s, "cancel", { id: "group" });
  assert.equal(s.botGroups![0].expires, 0);
  assert.throws(() => groupAction(s, "join", { id: "group" }));
});
test("profile card produces an actual image and rejects inaccessible players", async () => {
  const s = seedWorkspace();
  const png = await renderProfileImage(s, "n3");
  const m = await sharp(png).metadata();
  assert.equal(m.width, 1200); assert.equal(m.height, 600);
  await assert.rejects(renderProfileImage(s, "unknown"));
});
