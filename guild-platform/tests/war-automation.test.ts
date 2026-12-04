import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { seedWorkspace } from "../src/lib/seed";
import { dueOccurrences, type WarSchedule } from "../src/lib/war-schedule";
import { transaction, write } from "../src/lib/server/store";
import { db } from "../src/lib/server/database";
import { readAutomation, saveAutomation, triggerAutomation } from "../src/lib/server/war-automation";

process.env.NODEBASE_DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "zeta-automation-")), "test.sqlite");
const schedule: WarSchedule = { id: "6b214f00-0642-426f-b4a8-d72564ed12b0", title: "Weekly Node War", days: [5], time: "21:00", kind: "NODE_WAR", tier: "T1", capacity: 30, shared: true, leadHours: 24, enabled: true };
const now = Date.parse("2026-12-04T10:00:00Z"); // Friday 13:00 Turkey.
test("Turkey schedules respect weekdays, lead window, midnight, and disabled plans", () => {
  assert.deepEqual(dueOccurrences(schedule, now), ["2026-12-04T18:00:00.000Z"]);
  assert.deepEqual(dueOccurrences(schedule, Date.parse("2026-12-03T17:59:00Z")), []);
  assert.deepEqual(dueOccurrences(schedule, Date.parse("2026-12-04T18:00:00Z")), []);
  assert.deepEqual(dueOccurrences({ ...schedule, enabled: false }, now), []);
  assert.deepEqual(dueOccurrences({ ...schedule, days: [6], time: "00:15" }, Date.parse("2026-12-04T20:55:00Z")), ["2026-12-04T21:15:00.000Z"]);
});
test("cron is authenticated, guild scoped, concurrent-safe and revokes stale authority", async () => {
  await transaction(async () => { await write(seedWorkspace()); });
  await assert.rejects(saveAutomation("outsider", "nova", { action: "save", schedules: [schedule] }));
  await saveAutomation("demo-furkan", "nova", { action: "save", schedules: [schedule, { ...schedule, id: "151124b4-a447-4cb2-9c77-705effecf011" }] });
  const first = await saveAutomation("demo-furkan", "nova", { action: "rotate" });
  assert.ok(first.token);
  const publicConfig = await readAutomation("demo-furkan", "nova");
  assert.equal("token" in publicConfig, false);
  await assert.rejects(triggerAutomation("nova", "0".repeat(64), now));
  await assert.rejects(triggerAutomation("vanguard", first.token!, now));
  const results = await Promise.all(Array.from({ length: 6 }, () => triggerAutomation("nova", first.token!, now)));
  assert.equal(results.reduce((sum, r) => sum + r.created, 0), 1);
  const war = await transaction((s) => s.wars.filter((w) => w.title === schedule.title));
  assert.equal(war.length, 1);
  assert.equal(war[0].date, "2026-12-04T18:00:00.000Z");
  assert.equal(war[0].capacity, 30);
  assert.ok(war[0].allianceId);
  // Deleting a created war does not make the next cron invocation recreate it.
  await transaction(async (s) => { s.wars = s.wars.filter((w) => w.id !== war[0].id); await write(s); });
  assert.equal((await triggerAutomation("nova", first.token!, now)).created, 0);
  const second = await saveAutomation("demo-furkan", "nova", { action: "rotate" });
  await assert.rejects(triggerAutomation("nova", first.token!, now));
  assert.equal((await triggerAutomation("nova", second.token!, now)).created, 0);
  const stored = await db().prepare("SELECT token_hash FROM war_automation WHERE guild_id=?").get("nova");
  assert.notEqual(stored?.token_hash, second.token);
  await transaction(async (s) => { s.memberships[0].role = "member"; await write(s); });
  await assert.rejects(triggerAutomation("nova", second.token!, now));
  await assert.rejects(readAutomation("demo-furkan", "nova"));
});
