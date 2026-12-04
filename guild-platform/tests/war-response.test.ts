import { test } from "node:test";
import assert from "node:assert/strict";
import { seedWorkspace } from "../src/lib/seed";
import { respondToWar } from "../src/lib/war-actions";
import { setScope, DomainError } from "../src/lib/model";
test("default workspace opens the alliance", () =>
  assert.equal(seedWorkspace().scope, "alliance"));
test("a member can RSVP only for their own registered character and decline frees party slots", () => {
  const s = seedWorkspace();
  s.memberships[0].role = "member";
  const declined = respondToWar(s, "friday-node-war", {
    status: "declined",
    note: "Geç katılacağım",
  });
  const w = declined.wars[0];
  assert.equal(w.participantIds.includes("n3"), false);
  assert.ok(w.parties.every((p) => !p.playerIds.includes("n3")));
  assert.equal(w.parties[0].leaderId, null);
  assert.equal(w.responses!.n3.note, "Geç katılacağım");
  assert.equal(s.wars[0].participantIds.includes("n3"), true);
  assert.equal(declined.reports!.length, s.reports!.length);
  const attended = respondToWar(declined, w.id, {
    status: "attending",
    note: "Alternatifimle",
    character: { classId: "striker", spec: "awakening" },
  });
  assert.equal(attended.wars[0].characters.n3.classId, "striker");
  assert.equal(
    attended.wars[0].participantIds.filter((id) => id === "n3").length,
    1,
  );
  assert.throws(
    () =>
      respondToWar(s, w.id, {
        status: "attending",
        note: "",
        character: { classId: "hashashin", spec: "awakening" },
      }),
    DomainError,
  );
  assert.throws(
    () =>
      respondToWar(s, "private-vanguard", { status: "attending", note: "" }),
    DomainError,
  );
  assert.throws(
    () =>
      respondToWar(setScope(s, "ally"), w.id, {
        status: "attending",
        note: "",
      }),
    DomainError,
  );
});
test("clearing RSVP returns the member to unanswered without deleting reports", () => {
  const s = seedWorkspace();
  const next = respondToWar(s, "friday-node-war", {
    status: "unanswered",
    note: "",
  });
  assert.equal(next.wars[0].participantIds.includes("n3"), false);
  assert.equal(next.wars[0].responses?.n3, undefined);
  assert.equal(next.reports!.length, s.reports!.length);
});
