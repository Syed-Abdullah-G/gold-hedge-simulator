/**
 * "Hedge the vault": the game's rules, with no DOM so they can be tested (see test/game.test.mjs).
 *
 * You run the treasury of a jewellery business that holds gold. Each month has a brief: how far
 * gold could move, and the board's limit on the net loss you may take. You hedge by selling MCX
 * gold futures (GOLD: 1 kg a lot, GOLD Mini: 100 g a lot). Then the month plays out over 20
 * trading days, and the futures are settled in cash every day (mark-to-market, MTM): a short
 * position pays the exchange on days gold rises and receives on days it falls.
 *
 * - Net loss beyond the limit at month end: 0 points.
 * - Within the limit: 50 points, plus up to 50 more for the gold you left unhedged.
 *
 * Simplified: futures settle at the same price as the gold (no basis), prices are quoted per 10 g
 * in whole rupees (MCX's tick), no costs, and initial margin isn't modelled. Points are a score, not money.
 */

const paise = (x) => Math.round(x * 100) / 100 + 0;

/** MCX gold futures used in the game. Prices are quoted in ₹ per 10 g. */
export const CONTRACTS = {
  GOLD: { name: "GOLD", grams: 1000 },
  GOLDM: { name: "GOLD Mini", grams: 100 },
};
export const TRADING_DAYS = 20;

export const MISSIONS = [
  {
    name: "A quiet month",
    brief: "Not much news. Prices should stay fairly calm.",
    range: 4,
    limitPct: 1.5,
  },
  {
    name: "Budget day",
    brief: "The Union Budget may change the import duty on gold.",
    range: 8,
    limitPct: 2.5,
  },
  {
    name: "Wedding season",
    brief: "Strong demand is making prices jumpy.",
    range: 6,
    limitPct: 2,
  },
  {
    name: "Rate decision",
    brief: "A US interest-rate decision could swing gold sharply.",
    range: 12,
    limitPct: 3.5,
  },
  {
    name: "Global shock",
    brief: "Trouble abroad. Gold could jump or slump a long way.",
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

/** Rupee value of `grams` at a price quoted per 10 g. */
export const valueOf = (grams, price10) => paise((grams * price10) / 10);

/** Grams sold short for a number of GOLD and GOLD Mini lots. */
export const lotsToGrams = (gold, mini) => gold * CONTRACTS.GOLD.grams + mini * CONTRACTS.GOLDM.grams;

/** The same grams as GOLD + GOLD Mini lots, using as many 1 kg lots as possible. */
export function gramsToLots(grams) {
  const gold = Math.floor(grams / CONTRACTS.GOLD.grams);
  return { gold, mini: Math.round((grams - gold * CONTRACTS.GOLD.grams) / CONTRACTS.GOLDM.grams) };
}

/** If gold falls the full range, the net loss with this many grams hedged (a positive number of rupees). */
export function worstLoss(grams, price10, range, hedgedGrams) {
  return paise(valueOf(grams - hedgedGrams, price10) * (range / 100));
}

/** The fewest grams (whole 100 g lots) to hedge so that a full fall stays within the limit. */
export function safeGrams(grams, price10, range, limit) {
  const max = Math.floor(grams / CONTRACTS.GOLDM.grams) * CONTRACTS.GOLDM.grams;
  for (let h = 0; h <= max; h += CONTRACTS.GOLDM.grams) if (worstLoss(grams, price10, range, h) <= limit) return h;
  return max;
}

export function pointsFor(hedgePct, breached) {
  return breached ? 0 : 50 + Math.round((100 - hedgePct) / 2);
}

/**
 * The month's daily closing prices (₹ per 10 g, whole rupees): TRADING_DAYS + 1 numbers, starting at `start10`.
 * The month's overall move is drawn first (within ±range, 0.5% steps); the days wander around a straight
 * line to it (a "Brownian bridge"), so some days go against the month's direction.
 */
export function pricePath(random, start10, range, days = TRADING_DAYS) {
  const move = drawMove(random, range);
  const daily = range / 100 / Math.sqrt(days); // a day's typical swing, as a share of price
  const walk = [0];
  for (let d = 1; d <= days; d++) walk.push(walk[d - 1] + (random() + random() + random() - 1.5) * daily);
  const path = [start10];
  for (let d = 1; d <= days; d++) {
    const t = d / days;
    const x = walk[d] - t * walk[days] + t * (move / 100);
    path.push(Math.max(1, Math.round(start10 * (1 + x))));
  }
  return path;
}

/**
 * Plays one month from its daily prices.
 * @param {{ grams: number, path: number[], hedgedGrams: number, mission: typeof MISSIONS[number] }} m
 */
export function playMonth({ grams, path, hedgedGrams, mission }) {
  const start = path[0];
  const end = path[path.length - 1];
  const value = valueOf(grams, start);
  // Each day the short futures are settled in cash: −(lots' grams) × (today's price − yesterday's) / 10.
  const mtm = path.slice(1).map((p, i) => paise((-hedgedGrams * (p - path[i])) / 10));
  const hedgeChange = paise(mtm.reduce((s, x) => s + x, 0));
  const inventoryChange = paise(valueOf(grams, end) - value);
  const netChange = paise(inventoryChange + hedgeChange);
  const limit = limitFor(value, mission.limitPct);
  const breached = netChange < -limit;
  const hedgePct = grams > 0 ? (hedgedGrams / grams) * 100 : 0;
  const paid = mtm.filter((x) => x < 0);
  const received = mtm.filter((x) => x > 0);
  return {
    start, end, value, path, mtm,
    movePct: ((end - start) / start) * 100,
    hedgedGrams, hedgePct,
    inventoryChange, hedgeChange, netChange,
    paidTotal: paise(-paid.reduce((s, x) => s + x, 0)),
    paidDays: paid.length,
    receivedTotal: paise(received.reduce((s, x) => s + x, 0)),
    receivedDays: received.length,
    biggestPayment: paise(-Math.min(0, ...mtm)),
    limit, breached,
    points: pointsFor(hedgePct, breached),
    safeGrams: safeGrams(grams, start, mission.range, limit),
  };
}

export function rankFor(score, max) {
  const share = max > 0 ? score / max : 0;
  if (share >= 0.8) return { name: "Gold bar", line: "Vault master. You protected the business and kept its upside." };
  if (share >= 0.6) return { name: "Gold coin", line: "A steady treasurer. A little more precision and you’re at the top." };
  if (share >= 0.4) return { name: "Gold leaf", line: "Some months got away from you. Watch the worst case before you lock in." };
  return { name: "Gold dust", line: "The market won this time. Try hedging enough to stay inside the limit." };
}
