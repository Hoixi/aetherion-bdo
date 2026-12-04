import assert from "node:assert/strict";
import { applyCommand, issueCode, joinGuild, readWorkspace, closeDatabase, db, transaction, write, limit } from "../src/lib/server/store";
import { isPostgres, postgresParameters } from "../src/lib/server/database";
import { PARTY_PRESETS } from "../src/lib/party-options";
import { drainDiscordJob, enqueueInteraction } from "../src/lib/server/discord-worker";
async function main() {
  if (process.argv.includes("--local-fixture")) process.loadEnvFile("guild-platform/.qa/postgres-test.env");
  assert.ok(isPostgres(), "Set ZETA_DATABASE_URL to an isolated PostgreSQL test database.");
  const name = await db().prepare("SELECT current_database() AS name").get() as { name: string };
  assert.match(name.name, /^zeta_test/, "This test only runs on a dedicated zeta_test database.");
  const before = await readWorkspace("qa-owner");
  assert.equal(before.guilds.length, 0, "Use a fresh QA database.");
  assert.equal(postgresParameters("SELECT '?' AS literal, ? AS value"), "SELECT '?' AS literal, $1 AS value");
  const quoted = await db().prepare("SELECT '?' AS literal, ?::text AS value").get("A'B?") as { literal: string; value: string };
  assert.deepEqual(quoted, { literal: "?", value: "A'B?" });
  const code = await issueCode("platform", null);
  const results = await Promise.allSettled(["qa-owner", "qa-racer"].map((actor) => applyCommand(actor, undefined, "mine", "createGuild", [{ name: "QA Guild", tag: "QAG", region: "EU", code }])));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1, "Single-use access code must not race.");
  const owner = results[0].status === "fulfilled" ? "qa-owner" : "qa-racer";
  const initial = await readWorkspace(owner);
  const guild = initial.activeGuildId;
  await Promise.all(Array.from({ length: 16 }, (_, index) => applyCommand(owner, guild, "mine", "createWar", [{ title: `Concurrent ${index}`, date: "2026-12-10T21:00:00+03:00", capacity: 10, tier: "T1", shared: false }])));
  const updated = await readWorkspace(owner);
  assert.equal(updated.wars.length, 16, "Concurrent workspace writes must not overwrite each other.");
  const war = updated.wars[0];
  await applyCommand(owner, guild, "mine", "saveParty", [war.id, PARTY_PRESETS[0]]);
  const invite = await issueCode("member", guild);
  const joins = await Promise.allSettled(Array.from({ length: 6 }, (_, n) => joinGuild(`qa-member-${n}`, invite)));
  assert.equal(joins.filter((r) => r.status === "fulfilled").length, 1);
  const memberIndex = joins.findIndex((r) => r.status === "fulfilled");
  const member = await readWorkspace(`qa-member-${memberIndex}`, guild);
  assert.ok(member.wars.every((w) => w.parties.length === 0));
  await assert.rejects(applyCommand(`qa-member-${memberIndex}`, guild, "mine", "deleteWar", [war.id]));
  const oldRevision = (await readWorkspace(owner)).revision;
  await assert.rejects(transaction(async (state) => { state.revision += 1000; await write(state); throw new Error("rollback test"); }));
  assert.equal((await readWorkspace(owner)).revision, oldRevision);
  const limits = await Promise.allSettled(Array.from({ length: 12 }, () => limit("postgres-atomic-test", 3)));
  assert.equal(limits.filter((r) => r.status === "fulfilled").length, 3);
  const botToken = process.env.DISCORD_BOT_TOKEN, mode = process.env.NODEBASE_MODE, fetchOriginal = globalThis.fetch;
  try {
    process.env.DISCORD_BOT_TOKEN = "qa-only-not-a-real-token"; process.env.NODEBASE_MODE = "live";
    let callbacks = 0;
    globalThis.fetch = async () => { callbacks++; return Response.json({ ok: true }); };
    const i = { id: "100000000000000001", application_id: "100000000000000002", token: "fixture", type: 2, guild_id: "100000000000000003", member: { user: { id: owner } }, data: { name: "yardım" } };
    await Promise.all([enqueueInteraction(i), enqueueInteraction(i)]);
    await drainDiscordJob(); await drainDiscordJob();
    assert.equal(callbacks, 1, "Duplicate interactions must result in one job.");
    assert.equal((await db().prepare("SELECT status FROM discord_jobs WHERE id=?").get(i.id) as { status: string }).status, "done");
  } finally {
    globalThis.fetch = fetchOriginal;
    if (botToken === undefined) delete process.env.DISCORD_BOT_TOKEN; else process.env.DISCORD_BOT_TOKEN = botToken;
    if (mode === undefined) delete process.env.NODEBASE_MODE; else process.env.NODEBASE_MODE = mode;
  }
  console.log(JSON.stringify({ passed: true, backend: "postgresql", concurrentWrites: 16, atomicCodes: true, atomicRateLimits: true, rollback: true, memberRedaction: true, botQueue: true, realDiscordCalls: 0 }));
}
main().catch((e) => { console.error(e instanceof Error ? e.message : "PostgreSQL test failed"); process.exitCode = 1; }).finally(closeDatabase);
