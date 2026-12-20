import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MONTH, TRADING_DAYS, rng, drawMove, limitFor, valueOf, lotsToGrams, gramsToLots,
  worstLoss, safeGrams, pointsFor, pricePath, playMonth,
} from "../src/game.js";

// 10 kg vault, gold at ₹13,000 a gram (₹1,30,000 per 10 g, the unit the maths uses): worth ₹13 crore.
const grams = 10_000;
const start = 1_30_000;
const QUIET = { name: "test", brief: "", range: 4, limitPct: 1.5 }; // ±4%, limit 1.5%

test("same seed, same moves; every move inside the range in 0.5% steps", () => {
  const a = rng(42), b = rng(42);
  for (let i = 0; i < 500; i++) {
    const range = [4, 8, 12, 20][i % 4];
    const m = drawMove(a, range);
    assert.equal(m, drawMove(b, range));
    assert.ok(m >= -range && m <= range, `${m} in ±${range}`);
    assert.equal(m * 2, Math.round(m * 2));
    assert.ok(!Object.is(m, -0));
  }
});

test("MCX lots: GOLD is 1 kg, GOLD Mini is 100 g", () => {
  assert.equal(lotsToGrams(6, 2), 6200);
  assert.deepEqual(gramsToLots(6300), { gold: 6, mini: 3 });
  assert.deepEqual(gramsToLots(900), { gold: 0, mini: 9 });
  assert.equal(valueOf(grams, start), 13_00_00_000);
});

test("price path: 20 trading days of whole-rupee prices, ending on the month's move", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const r = rng(seed), check = rng(seed);
    const range = [4, 8, 12, 20][seed % 4];
    const path = pricePath(r, start, range);
    assert.equal(path.length, TRADING_DAYS + 1);
    assert.equal(path[0], start);
    for (const p of path) assert.ok(Number.isInteger(p) && p > 0);
    const move = drawMove(check, range); // the path draws its month move first
    assert.equal(path[TRADING_DAYS], Math.round(start * (1 + move / 100)));
  }
});

test("price path: days go both ways (not a straight line)", () => {
  const path = pricePath(rng(3), start, 8);
  const ups = path.slice(1).filter((p, i) => p > path[i]).length;
  const downs = path.slice(1).filter((p, i) => p < path[i]).length;
  assert.ok(ups > 0 && downs > 0, `${ups} up, ${downs} down`);
});

test("limit, worst case and the smallest safe hedge, worked by hand", () => {
  // A quiet month: ±4%, limit 1.5% of ₹13 crore = ₹19,50,000.
  const limit = limitFor(13_00_00_000, 1.5);
  assert.equal(limit, 19_50_000);
  // 6.2 kg hedged leaves 3.8 kg: a 4% fall loses 3,800 × 13,000 × 4% = ₹19,76,000 (over).
  assert.equal(worstLoss(grams, start, 4, 6200), 19_76_000);
  // 6.3 kg hedged leaves 3.7 kg: ₹19,24,000 (inside). Smallest safe hedge: 6 GOLD + 3 GOLD Mini.
  assert.equal(worstLoss(grams, start, 4, 6300), 19_24_000);
  assert.equal(safeGrams(grams, start, 4, limit), 6300);
});

test("daily MTM: a short pays on up days, receives on down days, and adds up to the month's hedge result", () => {
  // Prices per 10 g over a short "month" of 4 days.
  const path = [1_30_000, 1_31_000, 1_30_500, 1_33_000, 1_35_200];
  const m = playMonth({ grams, path, hedgedGrams: 6200, mission: QUIET });
  // 6.2 kg short = 620 units of 10 g. Day 1: +₹1,000 per 10 g → pay ₹6,20,000.
  assert.deepEqual(m.mtm, [-6_20_000, 3_10_000, -15_50_000, -13_64_000]);
  assert.equal(m.hedgeChange, -32_24_000);
  assert.equal(m.inventoryChange, 52_00_000); // 10 kg × ₹520 a gram
  assert.equal(m.netChange, 19_76_000);
  assert.equal(m.paidTotal, 35_34_000);
  assert.equal(m.paidDays, 3);
  assert.equal(m.receivedTotal, 3_10_000);
  assert.equal(m.receivedDays, 1);
  assert.equal(m.biggestPayment, 15_50_000);
  assert.equal(m.movePct, 4);
  assert.equal(m.hedgePct, 62);
  assert.equal(m.breached, false);
  assert.equal(m.points, 69); // 50 + round(38 / 2)
  assert.equal(m.safeGrams, 6300);
});

test("a fall beyond the limit scores 0", () => {
  // The game's month (±8%, limit 2.5%), 8% fall, 6 kg hedged: gold −₹1,04,00,000, futures +₹62,40,000, net −₹41,60,000 (limit ₹32,50,000).
  const m = playMonth({ grams, path: [1_30_000, 1_25_000, 1_19_600], hedgedGrams: 6000, mission: MONTH });
  assert.equal(m.inventoryChange, -1_04_00_000);
  assert.equal(m.hedgeChange, 62_40_000);
  assert.equal(m.netChange, -41_60_000);
  assert.equal(m.limit, 32_50_000);
  assert.equal(m.breached, true);
  assert.equal(m.points, 0);
  assert.equal(m.biggestPayment, 0); // a short never pays on a falling day
});

test("no hedge: no MTM at all, and no −0", () => {
  const m = playMonth({ grams, path: [1_30_000, 1_31_000, 1_29_000], hedgedGrams: 0, mission: QUIET });
  for (const x of m.mtm) assert.ok(Object.is(x, 0));
  assert.ok(Object.is(m.hedgeChange, 0));
  assert.equal(m.paidDays + m.receivedDays, 0);
});

test("the game's month: ±8%, limit 2.5% (₹32,50,000 on ₹13 crore); smallest safe hedge 6 GOLD + 9 GOLD Mini", () => {
  assert.equal(MONTH.range, 8);
  const limit = limitFor(valueOf(grams, start), MONTH.limitPct);
  assert.equal(limit, 32_50_000);
  // 6.9 kg hedged leaves 3.1 kg: an 8% fall loses ₹32,24,000 (inside); 6.8 kg leaves ₹33,28,000 (over).
  assert.equal(safeGrams(grams, start, MONTH.range, limit), 6900);
  assert.deepEqual(gramsToLots(6900), { gold: 6, mini: 9 });
});

test("points: 0 when breached, 50–100 when inside the limit", () => {
  assert.equal(pointsFor(100, false), 50);
  assert.equal(pointsFor(0, false), 100);
  assert.equal(pointsFor(10, true), 0);
});
