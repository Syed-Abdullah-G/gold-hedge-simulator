import { test } from "node:test";
import assert from "node:assert/strict";
import { MISSIONS, rng, drawMove, limitFor, worstLoss, safeHedge, pointsFor, playMonth, rankFor } from "../src/game.js";

const value = 13_00_00_000; // 10 kg at ₹13,000/g

test("same seed, same moves; every move inside the range in 0.5% steps", () => {
  const a = rng(42), b = rng(42);
  for (let i = 0; i < 500; i++) {
    const range = MISSIONS[i % MISSIONS.length].range;
    const m = drawMove(a, range);
    assert.equal(m, drawMove(b, range));
    assert.ok(m >= -range && m <= range, `${m} in ±${range}`);
    assert.equal(m * 2, Math.round(m * 2));
    assert.ok(!Object.is(m, -0));
  }
});

test("both ends of the range can come up", () => {
  const r = rng(7);
  const seen = new Set(Array.from({ length: 5000 }, () => drawMove(r, 4)));
  assert.ok(seen.has(-4) && seen.has(4) && seen.has(0));
  assert.equal(seen.size, 17); // −4, −3.5 … 4
});

test("limit and worst case, worked by hand", () => {
  // Budget day: ±8%, limit 2.5% of ₹13 crore = ₹32,50,000.
  assert.equal(limitFor(value, 2.5), 32_50_000);
  // Unhedged, an 8% fall loses ₹1,04,00,000; 70% hedged leaves 30% of that = ₹31,20,000.
  assert.equal(worstLoss(value, 8, 0), 1_04_00_000);
  assert.equal(worstLoss(value, 8, 70), 31_20_000);
  // 69% hedged leaves ₹32,24,000 (inside); 68% leaves ₹33,28,000 (outside). Lowest safe: 69%.
  assert.equal(safeHedge(value, 8, 32_50_000), 69);
});

test("points: 0 when breached, 50–100 when inside the limit", () => {
  assert.equal(pointsFor(100, false), 50);
  assert.equal(pointsFor(0, false), 100);
  assert.equal(pointsFor(69, false), 66); // 50 + round(15.5)
  assert.equal(pointsFor(10, true), 0);
});

test("a month: gold falls 8% at 60% hedged on Budget day breaches the limit", () => {
  const m = playMonth({ quantityKg: 10, pricePerGram: 13000, hedgePct: 60, movePct: -8, mission: MISSIONS[1] });
  assert.equal(m.inventoryChange, -1_04_00_000);
  assert.equal(m.hedgeChange, 62_40_000);
  assert.equal(m.netChange, -41_60_000);
  assert.equal(m.limit, 32_50_000);
  assert.equal(m.breached, true);
  assert.equal(m.points, 0);
  assert.equal(m.safeHedge, 69);
  assert.equal(m.newPricePerGram, 11960);
});

test("a month: a rise never breaches, even unhedged", () => {
  const m = playMonth({ quantityKg: 10, pricePerGram: 13000, hedgePct: 0, movePct: 8, mission: MISSIONS[1] });
  assert.equal(m.netChange, 1_04_00_000);
  assert.equal(m.breached, false);
  assert.equal(m.points, 100);
});

test("net loss exactly at the limit is inside it", () => {
  // ±4%, limit 1.5% = ₹19,50,000. A 4% fall at 62.5% hedged loses exactly 1.5%.
  const m = playMonth({ quantityKg: 10, pricePerGram: 13000, hedgePct: 62.5, movePct: -4, mission: MISSIONS[0] });
  assert.equal(m.netChange, -19_50_000);
  assert.equal(m.breached, false);
});

test("ranks", () => {
  assert.equal(rankFor(400, 500).name, "Gold bar");
  assert.equal(rankFor(300, 500).name, "Gold coin");
  assert.equal(rankFor(200, 500).name, "Gold leaf");
  assert.equal(rankFor(0, 500).name, "Gold dust");
});
