import { test } from "node:test";
import assert from "node:assert/strict";
import { seedWorkspace } from "../src/lib/seed";
import { PARTY_PRESETS } from "../src/lib/party-options";
import {
  accessibleGuildIds,
  visibleWars,
  setScope,
  assignPlayer,
  saveParty,
  renameAlliance,
  createGuild,
  importMembers,
  selectCharacter,
  addMapPoint,
  removeMapPoint,
  switchGuild,
  DomainError,
} from "../src/lib/model";

test("only own and accepted allied guilds are visible; allied private wars stay private", () => {
  const s = seedWorkspace();
  assert.deepEqual(accessibleGuildIds(s), ["nova", "vanguard"]);
  assert.equal(
    visibleWars(s).some((w) => w.id === "private-vanguard"),
    false,
  );
  assert.throws(() => switchGuild(s, "umbra"), DomainError);
});
test("ally view rejects mutations", () => {
  const s = setScope(seedWorkspace(), "ally");
  assert.throws(
    () => assignPlayer(s, "friday-node-war", "n1", "support"),
    DomainError,
  );
});
test("alliance naming is immutable and restricted to founder", () => {
  const s = seedWorkspace();
  const next = renameAlliance(s, "New Alliance");
  assert.equal(s.alliances[0].name, "Northern Oath");
  assert.equal(next.alliances[0].name, "New Alliance");
  assert.throws(
    () => renameAlliance({ ...s, actorId: "outsider" }, "Hidden"),
    DomainError,
  );
});
test("platform code opens an empty owned guild; alliance code cannot redeem platform access", () => {
  const s = seedWorkspace();
  assert.throws(
    () =>
      createGuild(s, {
        name: "Eclipse",
        tag: "ECL",
        region: "EU",
        code: "VANGUARD-ALLY",
      }),
    DomainError,
  );
  const next = createGuild(s, {
    name: "Eclipse",
    tag: "ECL",
    region: "EU",
    code: "NODEBASE-DEMO",
  });
  assert.equal(next.memberships.at(-1)?.guildId, next.activeGuildId);
  assert.equal(visibleWars(next).length, 0);
  assert.equal(s.guilds.length, 3);
});
test("moving a player is atomic, removes duplicates and clears previous leader", () => {
  const next = assignPlayer(
    seedWorkspace(),
    "friday-node-war",
    "n3",
    "support",
  );
  const parties = next.wars[0].parties;
  assert.equal(
    parties.flatMap((p) => p.playerIds).filter((id) => id === "n3").length,
    1,
  );
  assert.equal(parties[0].leaderId, null);
  assert.ok(parties[2].playerIds.includes("n3"));
});
test("party capacity and registered character boundaries are enforced", () => {
  const s = seedWorkspace();
  assert.throws(
    () =>
      saveParty(
        s,
        "friday-node-war",
        { ...PARTY_PRESETS[0], capacity: 2 },
        "engage",
      ),
    DomainError,
  );
  const full = structuredClone(s);
  full.wars[0].parties[2].capacity = 2;
  assert.throws(
    () => assignPlayer(full, "friday-node-war", "n2", "support"),
    DomainError,
  );
  assert.throws(
    () => assignPlayer(s, "friday-node-war", "n10", "support"),
    DomainError,
  );
  assert.throws(
    () =>
      selectCharacter(s, "friday-node-war", "n2", {
        classId: "shai",
        spec: "awakening",
      }),
    DomainError,
  );
  assert.equal(
    selectCharacter(s, "friday-node-war", "n2", {
      classId: "savasci",
      spec: "succession",
    }).wars[0].characters.n2.classId,
    "savasci",
  );
});
test("CSV import validates the entire batch and leaves unknown metrics empty", () => {
  const s = seedWorkspace();
  assert.throws(
    () =>
      importMembers(
        s,
        "name,classId,spec,ap,dp\nNew,savasci,succession,300,400\nBad,invalid,succession,300,400",
      ),
    DomainError,
  );
  assert.equal(s.players.length, 18);
  const next = importMembers(
    s,
    "name,classId,spec,ap,dp\nNew,savasci,succession,300,400",
  );
  assert.equal(next.players.at(-1)?.attendance, null);
  assert.throws(
    () =>
      importMembers(
        next,
        "name,classId,spec,ap,dp\nNew,savasci,succession,300,400",
      ),
    DomainError,
  );
});
test("map coordinates and point ownership are enforced", () => {
  const s = seedWorkspace();
  assert.throws(
    () => addMapPoint(s, { label: "Invalid", nx: 2, ny: 0.5 }),
    DomainError,
  );
  const next = addMapPoint(s, { label: "Rally", nx: 0.5, ny: 0.4 });
  assert.equal(next.mapPoints.length, 1);
  assert.equal(removeMapPoint(next, next.mapPoints[0].id).mapPoints.length, 0);
  next.mapPoints[0].guildId = "vanguard";
  assert.throws(() => removeMapPoint(next, next.mapPoints[0].id), DomainError);
});
