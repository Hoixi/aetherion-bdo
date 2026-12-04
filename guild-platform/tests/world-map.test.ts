import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizedWorld, worldNormalized } from "../src/lib/world-map";
import { dunyaToProj, projToDunya, karoSatiri } from "../src/lib/bdo-harita";
import { seedWorkspace } from "../src/lib/seed";
import { addMapPoint } from "../src/lib/model";
test("old war map projection preserves world axes and normalized marker positions", () => {
  for (const [x, z] of [[0, 0], [-400000, 200000], [1000000, -500000]]) {
    const p = worldNormalized(x, z), restored = normalizedWorld(p.nx, p.ny);
    assert.ok(Math.abs(restored.x - x) < 0.001);
    assert.ok(Math.abs(restored.z - z) < 0.001);
    const game = projToDunya(...dunyaToProj(x, z));
    assert.deepEqual(game, [x, z]);
  }
  assert.equal(karoSatiri(0), -1);
  assert.equal(karoSatiri(-1), 0);
});
test("world markers keep their space without changing legacy Edania records", () => {
  const old = addMapPoint(seedWorkspace(), { label: "Legacy", nx: 0.8, ny: 0.3 });
  const next = addMapPoint(old, { label: "World", nx: 0.5, ny: 0.5, space: "world" });
  assert.equal(next.mapPoints[0].space, undefined);
  assert.equal(next.mapPoints[1].space, "world");
  assert.deepEqual(next.mapPoints[0], old.mapPoints[0]);
});
