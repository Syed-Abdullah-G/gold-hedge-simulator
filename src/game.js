/**
 * "Hedge the vault": the game's rules, with no DOM so they can be tested (see test/game.test.mjs).
 *
 * You run the treasury of a jewellery business that holds gold. Each month has a brief: how far
 * gold could move, and the board's limit on the net loss you may take. You pick a hedge (short
 * futures on part of the gold), then the month's move is revealed.
 *
 * - Net loss beyond the limit: 0 points.
 * - Within the limit: 50 points, plus up to 50 more for the gold you left unhedged
 *   (over-hedging protects you, but the business gives up all the upside).
 *
 * Same simplifications as the calculator: futures move exactly with gold, no costs, no margin.
 * Points are a game score, not money.
 */
import { goldHedge } from "./calc.js";

const paise = (x) => Math.round(x * 100) / 100 + 0;

export const MISSIONS = [
  {
    name: "A quiet month",
    brief: "Not much on the calendar. Gold could drift up to 4% either way.",
    range: 4,
    limitPct: 1.5,
  },
  {
    name: "Budget day",
    brief: "The Union Budget may touch import duty on gold. Prices could move up to 8% either way.",
    range: 8,
    limitPct: 2.5,
  },
  {
    name: "Wedding season",
    brief: "Demand is strong and prices are jumpy: up to 6% either way.",
    range: 6,
    limitPct: 2,
  },
  {
    name: "Rate decision",
    brief: "A US interest-rate decision could swing gold by up to 12%.",
    range: 12,
    limitPct: 3.5,
  },
  {
    name: "Global shock",
    brief: "Trouble abroad. Gold could jump or slump by as much as 20%.",
    range: 20,
    limitPct: 4,
  },
];

export const MAX_POINTS = 100;

/** Small seeded random generator (mulberry32), so a game can be replayed from its seed. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A move anywhere from −range% to +range%, in 0.5% steps. Never −0. */
export function drawMove(random, range) {
  const steps = range * 2; // half-percent steps on each side
  return (Math.floor(random() * (steps * 2 + 1)) - steps) / 2 + 0;
}

/** Board limit for the month, in rupees: a share of what the gold is worth at the start of it. */
export function limitFor(value, limitPct) {
  return paise((value * limitPct) / 100);
}

/** If gold falls the full range, the net loss at this hedge (a positive number of rupees). */
export function worstLoss(value, range, hedgePct) {
  return paise(value * (range / 100) * (1 - hedgePct / 100));
}

/** The lowest whole-number hedge % that keeps the worst case within the limit. */
export function safeHedge(value, range, limit) {
  for (let h = 0; h <= 100; h++) if (worstLoss(value, range, h) <= limit) return h;
  return 100;
}

export function pointsFor(hedgePct, breached) {
  return breached ? 0 : 50 + Math.round((100 - hedgePct) / 2);
}

/**
 * Plays one month.
 * @param {{ quantityKg: number, pricePerGram: number, hedgePct: number, movePct: number, mission: typeof MISSIONS[number] }} m
 */
export function playMonth({ quantityKg, pricePerGram, hedgePct, movePct, mission }) {
  const r = goldHedge({ quantityKg, pricePerGram, hedgePct, movePct });
  const limit = limitFor(r.originalValue, mission.limitPct);
  const breached = r.netChange < -limit;
  return {
    ...r,
    hedgePct,
    movePct,
    limit,
    breached,
    points: pointsFor(hedgePct, breached),
    safeHedge: safeHedge(r.originalValue, mission.range, limit),
  };
}

export function rankFor(score, max) {
  const share = max > 0 ? score / max : 0;
  if (share >= 0.8) return { name: "Gold bar", line: "Vault master. You protected the business and kept its upside." };
  if (share >= 0.6) return { name: "Gold coin", line: "A steady treasurer. A little more precision and you’re at the top." };
  if (share >= 0.4) return { name: "Gold leaf", line: "Some months got away from you. Watch the worst case before you lock in." };
  return { name: "Gold dust", line: "The market won this time. Try hedging enough to stay inside the limit." };
}
