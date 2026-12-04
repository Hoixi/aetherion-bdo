import { test } from "node:test";
import assert from "node:assert/strict";
import { seedWorkspace } from "../src/lib/seed";
import { importReports } from "../src/lib/reports";
import {
  playerProfile,
  reportPlayers,
  playerRole,
} from "../src/lib/player-views";
test("report imports accept old CSV and preserve explicit zero vs missing optional statistics", () => {
  const s = seedWorkspace();
  const updated = importReports(
    s,
    "example-war-30",
    "playerId,damage,castleDamage,kills,deaths,attended,cc,damageTaken,healingSelf,healingAllies,aliveSeconds,traps,killStreak\nn1,940000,7000000,22,12,1,315,565000,483000,,362,0,2",
  );
  const r = updated.reports!.find((r) => r.warId === "example-war-30")!;
  assert.equal(r.cc, 315);
  assert.equal(r.healingAllies, null);
  assert.equal(r.traps, 0);
  assert.equal(r.aliveSeconds, 362);
  assert.equal(r.classId, "vahsi");
  assert.equal(r.spec, "awakening");
  assert.equal(
    s.reports!.find((r) => r.warId === "example-war-30")!.cc,
    undefined,
  );
  assert.throws(() =>
    importReports(
      s,
      "example-war-30",
      "playerId,damage,castleDamage,kills,deaths,attended,cc\nn1,10,20,1,1,1,-1",
    ),
  );
  assert.throws(() =>
    importReports(
      s,
      "example-war-30",
      "playerId,damage,castleDamage,kills,deaths,attended,unknown\nn1,10,20,1,1,1,1",
    ),
  );
});
test("profiles expose accepted allies and visible wars, never unrelated guilds", () => {
  const s = seedWorkspace();
  assert.ok(playerProfile(s, "n1"));
  const ally = playerProfile(s, "v1")!;
  assert.ok(ally);
  assert.equal(
    ally.wars.some((w) => w.id === "private-vanguard"),
    false,
  );
  s.players.push({ ...s.players[0], id: "hidden-member", guildId: "umbra" });
  assert.equal(playerProfile(s, "hidden-member"), null);
  s.alliances = [];
  assert.equal(playerProfile(s, "v1"), null);
});
test("profile statistics include all visible reports and record selected characters", () => {
  const s = seedWorkspace();
  const updated = importReports(
    s,
    "example-war-30",
    "playerId,damage,castleDamage,kills,deaths,attended\nn1,940000,7000000,22,12,1",
  );
  const profile = playerProfile(updated, "n1")!;
  assert.equal(profile.reports.length, 5);
  assert.equal(profile.best!.damage, 940000);
  assert.equal(
    profile.total("kills"),
    22 +
      profile.reports
        .filter((r) => r.warId !== "example-war-30")
        .reduce((sum, r) => sum + r.kills, 0),
  );
  assert.ok(profile.classes.some(([id]) => id === "vahsi"));
  assert.equal(reportPlayers(updated, "private-vanguard").length, 0);
  assert.equal(
    playerRole(
      s,
      s.players.find((p) => p.id === "n3")!,
    ),
    "owner",
  );
  assert.equal(
    playerRole(
      s,
      s.players.find((p) => p.id === "n1")!,
    ),
    "member",
  );
});
