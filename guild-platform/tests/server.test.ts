import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { issueCode, applyCommand, readWorkspace, joinGuild, } from "../src/lib/server/store";
import { DomainError, createGuild, selfPlayerId } from "../src/lib/model";
import { ranking, importReports } from "../src/lib/reports";
import { seedWorkspace } from "../src/lib/seed";
import { updateProfile, saveEntry, deleteEntry } from "../src/lib/operations";
import { autoAssign, updateWar, deleteWar } from "../src/lib/war-actions";
process.env.NODEBASE_DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "nodebase-test-")), "test.sqlite");
test("the same actor has distinct player records in different guilds", () => {
    const s = seedWorkspace();
    const other = createGuild(s, {
        name: "Second Guild",
        tag: "SEC",
        region: "EU",
        code: "NODEBASE-DEMO",
    });
    const next = updateProfile(other, {
        name: "Second Warrior",
        classId: "savasci",
        spec: "awakening",
        ap: 300,
        dp: 400,
        alternatives: [],
    });
    assert.notEqual(selfPlayerId(next), selfPlayerId(s));
    assert.equal(next.players.find((p) => p.id === "n3")!.name, "Xiuu");
    assert.equal(next.players.find((p) => p.id === selfPlayerId(next))!.name, "Second Warrior");
});
test("war editing, balanced assignment and deletion retain capacity and report consistency", () => {
    const s = seedWorkspace();
    const next = autoAssign(s, "friday-node-war");
    const w = next.wars[0];
    const ids = w.parties.flatMap((p) => p.playerIds);
    assert.equal(ids.length, new Set(ids).size);
    assert.ok(w.parties.every((p) => p.playerIds.length <= p.capacity));
    assert.ok(ids.length <= w.capacity);
    assert.deepEqual(w.parties[0].playerIds.slice(0, 3), ["n1", "n2", "n3"]);
    assert.throws(() => updateWar(next, w.id, {
        title: w.title,
        date: w.date,
        capacity: 1,
        notes: "",
    }), DomainError);
    const edited = updateWar(next, w.id, {
        title: "Updated war",
        date: w.date,
        capacity: 20,
        notes: "Bring supplies",
        result: "win",
    });
    assert.equal(edited.wars[0].result, "win");
    const oldWar = s.wars.find((w) => w.id.startsWith("example-war-"))!;
    const deleted = deleteWar(s, oldWar.id);
    assert.ok(!deleted.wars.some((w) => w.id === oldWar.id));
    assert.ok(!deleted.reports!.some((r) => r.warId === oldWar.id));
});
test("server persistence enforces membership, single-use codes and distinct invite types", async () => {
    const first = await issueCode("platform", null);
    const a = await applyCommand("owner-a", undefined, "mine", "createGuild", [
        { name: "Guild Alpha", tag: "ALP", region: "EU", code: first },
    ]);
    assert.equal(a.guilds.length, 1);
    assert.equal(a.memberships[0].role, "owner");
    await assert.rejects(async () => await applyCommand("owner-b", undefined, "mine", "createGuild", [
        { name: "Guild Beta", tag: "BET", region: "EU", code: first },
    ]), DomainError);
    const second = await issueCode("platform", null);
    const b = await applyCommand("owner-b", undefined, "mine", "createGuild", [
        { name: "Guild Beta", tag: "BET", region: "EU", code: second },
    ]);
    assert.equal((await readWorkspace("owner-a")).guilds.length, 1);
    await assert.rejects(async () => await readWorkspace("owner-a", b.activeGuildId), DomainError);
    const invite = await issueCode("member", a.activeGuildId);
    const member = await joinGuild("member-c", invite);
    assert.equal(member.memberships[0].role, "member");
    await assert.rejects(async () => await joinGuild("member-d", invite), DomainError);
    await assert.rejects(async () => await applyCommand("member-c", a.activeGuildId, "mine", "renameAlliance", [
        "Escalation",
    ]), DomainError);
    const allianceCode = await issueCode("alliance", b.activeGuildId);
    await assert.rejects(async () => await joinGuild("outsider", allianceCode), DomainError);
    const allied = await applyCommand("owner-a", a.activeGuildId, "mine", "createAlliance", ["Shared Alliance", allianceCode]);
    assert.equal(allied.alliances[0].guildIds.length, 2);
    const privateWar = await applyCommand("owner-b", b.activeGuildId, "mine", "createWar", [
        {
            title: "Private operation",
            date: "2026-12-04T18:00:00Z",
            tier: "T1",
            shared: false,
            capacity: 10,
        },
    ]);
    assert.equal((await readWorkspace("owner-a", a.activeGuildId)).wars.some((w) => w.id === privateWar.wars[0].id), false);
    await assert.rejects(async () => await applyCommand("owner-a", a.activeGuildId, "mine", "__proto__", []));
});
test("last-five ranking excludes future wars, sums reports and imports atomically", () => {
    const s = seedWorkspace(), r = ranking(s);
    assert.equal(r.wars.length, 5);
    assert.equal(r.rows.length, 17);
    assert.ok(r.rows.every((row) => row.damage > 0 && row.reports === 5));
    assert.ok(r.rows[0].damage >= r.rows[1].damage);
    const war = r.wars[0];
    const original = s.reports!.length;
    assert.throws(() => importReports(s, war.id, "playerId,damage,castleDamage,kills,deaths,attended\nn1,100,200,1,1,1\noutsider,200,200,1,1,1"), DomainError);
    assert.equal(s.reports!.length, original);
    const updated = importReports(s, war.id, "playerId,damage,castleDamage,kills,deaths,attended\nn1,9999,200,1,1,1");
    assert.equal(updated.reports!.filter((r) => r.warId === war.id).length, 1);
});
test("profiles and guild content preserve actor and guild boundaries", () => {
    const s = seedWorkspace();
    const next = updateProfile(s, {
        name: "My Warrior",
        classId: "savasci",
        spec: "succession",
        ap: 310,
        dp: 410,
        alternatives: [],
    });
    assert.equal(next.players.find((p) => p.id === "n3")!.name, "My Warrior");
    assert.equal(s.players.find((p) => p.id === "n3")!.name, "Xiuu");
    const posted = saveEntry(s, {
        kind: "announcement",
        title: "Preparation",
        body: "Bring supplies",
    });
    const id = posted.modules!.entries[0].id;
    assert.throws(() => deleteEntry({ ...posted, activeGuildId: "vanguard" }, id), DomainError);
});
