/**
 * The game screens. Rules live in game.js; this file only draws.
 * All text is set with textContent, never as HTML.
 */
import { inr, pct, qty } from "./calc.js";
import {
  MISSIONS, MAX_POINTS, TRADING_DAYS, CONTRACTS, rng, pricePath, limitFor, valueOf,
  lotsToGrams, gramsToLots, worstLoss, playMonth, rankFor,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const SVG = "http://www.w3.org/2000/svg";
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function setChange(el, value, text) {
  el.textContent = text;
  el.classList.add("chg");
  el.classList.toggle("up", value > 0);
  el.classList.toggle("down", value < 0);
  el.classList.toggle("flat", value === 0);
}

/** Move percentages are worked out from whole-rupee prices, so show at most two decimals. */
const movePct = (v, opts) => pct(Math.round(v * 100) / 100 + 0, opts);
const per10 = (p) => `${inr(p)} per 10 g`;
const lotsText = ({ gold, mini }) =>
  gold + mini === 0 ? "None" : [gold && `${gold} GOLD`, mini && `${mini} GOLD Mini`].filter(Boolean).join(" + ");

/** A seed from the address (?seed=123, for replays and tests) or a fresh random one. */
function newSeed(fixed) {
  if (fixed !== undefined) return fixed;
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function el(name, attrs = {}, parent) {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/**
 * Price line (top) and daily MTM bars (bottom), drawn up to day `upto`.
 * Fixed scales for the whole month so nothing jumps while the days play out.
 */
function drawChart(svg, r, upto) {
  // Drawn at the chart's real width, so text stays the same size on phones and desktops.
  const W = Math.max(260, Math.round(svg.getBoundingClientRect().width) || 600), L = 6, R = 6;
  const top = 14, priceH = 140, barMid = 206, barH = 28;
  svg.setAttribute("viewBox", `0 0 ${W} 240`);
  const x = (d) => L + ((W - L - R) * d) / TRADING_DAYS;
  const lo = Math.min(...r.path), hi = Math.max(...r.path);
  const pad = Math.max((hi - lo) * 0.12, r.start * 0.002);
  const y = (p) => top + priceH - ((p - (lo - pad)) / (hi - lo + 2 * pad)) * priceH;
  const maxM = Math.max(1, ...r.mtm.map(Math.abs));

  svg.replaceChildren();
  // Start price, dashed (its label goes on top of the line, below).
  el("line", { x1: L, x2: W - R, y1: y(r.start), y2: y(r.start), class: "c-base" }, svg);
  // MTM zero line and section label.
  el("line", { x1: L, x2: W - R, y1: barMid, y2: barMid, class: "c-zero" }, svg);
  const mtmLbl = el("text", { x: L + 2, y: barMid - barH - 4, class: "c-lbl" }, svg);
  mtmLbl.textContent = r.hedgedGrams > 0 ? "Daily MTM" : "No futures sold, so no MTM";

  const slot = (W - L - R) / TRADING_DAYS;
  for (let d = 1; d <= upto; d++) {
    const m = r.mtm[d - 1];
    if (m === 0) continue;
    const h = Math.max(1.5, (Math.abs(m) / maxM) * barH);
    el("rect", { x: x(d) - slot * 0.32, width: slot * 0.64, y: m < 0 ? barMid : barMid - h, height: h, rx: 1.5, class: m < 0 ? "c-pay" : "c-recv" }, svg);
  }
  const pts = r.path.slice(0, upto + 1).map((p, d) => `${x(d).toFixed(1)},${y(p).toFixed(1)}`).join(" ");
  el("polyline", { points: pts, class: "c-line" }, svg);
  const last = r.path[upto];
  el("circle", { cx: x(upto), cy: y(last), r: 5, class: "c-dot" }, svg);
  const startLbl = el("text", { x: L + 2, y: y(r.start) + (r.path.slice(1, 6).some((p) => p > r.start) ? 18 : -8), class: "c-lbl" }, svg);
  startLbl.textContent = `Start ${inr(r.start)}`;
  const tag = el("text", { x: Math.min(x(upto), W - R - 4), y: y(last) + (last >= r.start ? -10 : 20), class: "c-lbl c-now", "text-anchor": upto > TRADING_DAYS * 0.6 ? "end" : "middle" }, svg);
  tag.textContent = inr(last);
}

export function initPlay({ quantityKg, pricePerGram, seed: fixedSeed }) {
  const grams = quantityKg * 1000;
  const maxGold = Math.floor(grams / CONTRACTS.GOLD.grams);
  const maxGrams = Math.floor(grams / CONTRACTS.GOLDM.grams) * CONTRACTS.GOLDM.grams;
  const startPrice10 = Math.round(pricePerGram * 10);
  let state;
  let lots = { gold: 0, mini: 0 };
  let busy = false;
  let games = 0;

  const show = (id) => {
    for (const s of ["intro", "round", "end"]) $(s).hidden = s !== id;
  };

  function newGame(seed) {
    state = { random: rng(seed), month: 0, price: startPrice10, score: 0, history: [] };
  }

  const mission = () => MISSIONS[state.month];

  function drawHud() {
    $("hud-month").textContent = `${Math.min(state.month + 1, MISSIONS.length)} of ${MISSIONS.length}`;
    $("hud-score").textContent = String(state.score);
    $("pips").replaceChildren(
      ...MISSIONS.map((_, i) => {
        const li = document.createElement("li");
        const h = state.history[i];
        li.className = h ? (h.breached ? "bad" : "ok") : i === state.month ? "now" : "";
        return li;
      }),
    );
  }

  function drawMonth() {
    const m = mission();
    const value = valueOf(grams, state.price);
    $("m-name").textContent = m.name;
    $("m-brief").textContent = m.brief;
    $("m-value").textContent = inr(value);
    $("m-price").textContent = inr(state.price);
    $("m-range").textContent = `±${pct(m.range)}`;
    $("m-limit").textContent = inr(limitFor(value, m.limitPct));
    lots = gramsToLots(Math.min(maxGrams, Math.round(grams / 2 / 100) * 100)); // start at about half
    drawChoice();
    drawHud();
    $("choose").hidden = false;
    $("reveal").hidden = true;
    busy = false;
  }

  function setLots(gold, mini) {
    gold = Math.max(0, Math.min(maxGold, gold));
    mini = Math.max(0, Math.min(9, mini));
    // Never hedge more gold than the vault holds.
    while (lotsToGrams(gold, mini) > maxGrams && mini > 0) mini--;
    while (lotsToGrams(gold, mini) > maxGrams && gold > 0) gold--;
    lots = { gold, mini };
    drawChoice();
  }

  function drawChoice() {
    const m = mission();
    const value = valueOf(grams, state.price);
    const hedged = lotsToGrams(lots.gold, lots.mini);
    const share = grams > 0 ? (hedged / grams) * 100 : 0;
    const limit = limitFor(value, m.limitPct);
    const worst = worstLoss(grams, state.price, m.range, hedged);
    const points = 50 + Math.round((100 - share) / 2);

    $("gold-n").textContent = String(lots.gold);
    $("mini-n").textContent = String(lots.mini);
    $("gold-minus").disabled = lots.gold === 0;
    $("mini-minus").disabled = lots.mini === 0;
    $("gold-plus").disabled = lotsToGrams(lots.gold + 1, 0) > maxGrams;
    $("mini-plus").disabled = lots.mini >= 9 ? lotsToGrams(lots.gold + 1, 0) > maxGrams : lotsToGrams(lots.gold, lots.mini + 1) > maxGrams;
    $("g-hedged").textContent = `${qty(hedged)} of ${qty(grams)} (${movePct(share)})`;
    $("g-meter").style.width = `${Math.min(100, share)}%`;

    const fall = `If gold falls ${pct(m.range)}, you lose ${worst > 0 ? inr(worst) : "nothing"}`;
    const status = $("p-status");
    if (worst <= limit) {
      status.className = "status safe";
      status.textContent = `Safe. ${fall}, within the ${inr(limit)} limit. You score ${points} points.`;
    } else {
      status.className = "status risky";
      status.textContent = `Risky. ${fall}, over the ${inr(limit)} limit. If gold doesn’t fall that far, you score ${points} points.`;
    }
  }

  // GOLD Mini past 9 rolls over into one more GOLD lot (10 × 100 g = 1 kg).
  $("gold-minus").addEventListener("click", () => setLots(lots.gold - 1, lots.mini));
  $("gold-plus").addEventListener("click", () => setLots(lots.gold + 1, lots.mini));
  $("mini-minus").addEventListener("click", () => setLots(lots.gold, lots.mini - 1));
  $("mini-plus").addEventListener("click", () => (lots.mini >= 9 ? setLots(lots.gold + 1, 0) : setLots(lots.gold, lots.mini + 1)));

  function burstCoins(anchor) {
    if (reduceMotion()) return;
    const app = document.querySelector(".app");
    const a = anchor.getBoundingClientRect();
    const b = app.getBoundingClientRect();
    for (let i = 0; i < 14; i++) {
      const c = document.createElement("i");
      c.className = "coin";
      c.style.left = `${a.right - b.left - 40}px`;
      c.style.top = `${a.top - b.top + a.height / 2}px`;
      const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
      const dist = 50 + Math.random() * 60;
      c.style.setProperty("--dx", `${Math.cos(ang) * dist}px`);
      c.style.setProperty("--dy", `${Math.sin(ang) * dist - 30}px`);
      app.appendChild(c);
      setTimeout(() => c.remove(), 1100);
    }
  }

  function dayText(r, d) {
    const p = r.path[d];
    const ch = p - r.path[d - 1];
    const m = r.mtm[d - 1];
    const gold = ch > 0 ? `gold up ${inr(ch)}` : ch < 0 ? `gold down ${inr(-ch)}` : "gold unchanged";
    const cash = m < 0 ? `you pay MCX ${inr(-m)}` : m > 0 ? `MCX pays you ${inr(m)}` : "no MTM";
    return `Day ${d}: ${inr(p)} per 10 g, ${gold}, ${cash}.`;
  }

  function lock() {
    if (busy) return;
    busy = true;
    const m = mission();
    const hedgedGrams = lotsToGrams(lots.gold, lots.mini);
    const path = pricePath(state.random, state.price, m.range);
    const r = playMonth({ grams, path, hedgedGrams, mission: m });
    r.lots = { ...lots };

    $("choose").hidden = true;
    $("reveal").hidden = false;
    for (const id of ["v-inv", "v-hedge", "v-net", "v-paid", "v-recv", "v-big", "lesson"]) $(id).textContent = "";
    $("t-line").textContent = "The month is trading…";
    for (const id of ["verdict", "next"]) $(id).hidden = true;
    for (const node of document.querySelectorAll(".sum, .mtm")) node.hidden = true;

    const svg = $("chart");
    const finish = () => {
      drawChart(svg, r, TRADING_DAYS);
      $("t-day").textContent = r.hedgedGrams > 0
        ? `MTM was paid or received on each trading day that gold moved.`
        : "With no futures sold, nothing was paid or received.";
      showResult(r);
    };
    if (reduceMotion()) return finish();
    let d = 0;
    drawChart(svg, r, 0);
    const timer = setInterval(() => {
      d += 1;
      drawChart(svg, r, d);
      $("t-day").textContent = dayText(r, d);
      if (d >= TRADING_DAYS) { clearInterval(timer); setTimeout(finish, 350); }
    }, 110);
  }

  function showResult(r) {
    const word = r.movePct > 0 ? `rose ${movePct(r.movePct)}` : r.movePct < 0 ? `fell ${movePct(-r.movePct)}` : "ended where it started";
    const moveEl = document.createElement("span");
    setChange(moveEl, r.movePct, `Gold ${word} this month:`);
    const prices = document.createElement("strong");
    prices.className = "nw";
    prices.textContent = r.end === r.start ? per10(r.end) : `${inr(r.start)} → ${per10(r.end)}`;
    $("t-line").replaceChildren(moveEl, document.createTextNode(" "), prices);

    setChange($("v-inv"), r.inventoryChange, inr(r.inventoryChange, { signed: true }));
    setChange($("v-hedge"), r.hedgeChange, inr(r.hedgeChange, { signed: true }));
    setChange($("v-net"), r.netChange, inr(r.netChange, { signed: true }));
    $("v-paid").textContent = r.paidDays ? `${inr(r.paidTotal)} on ${r.paidDays} day${r.paidDays === 1 ? "" : "s"}` : "Nothing";
    $("v-recv").textContent = r.receivedDays ? `${inr(r.receivedTotal)} on ${r.receivedDays} day${r.receivedDays === 1 ? "" : "s"}` : "Nothing";
    $("v-big").textContent = r.biggestPayment ? inr(r.biggestPayment) : "None";
    for (const node of document.querySelectorAll(".sum, .mtm")) node.hidden = false;

    const verdict = $("verdict");
    verdict.className = `verdict ${r.breached ? "lose" : "win"}`;
    const text = document.createElement("span");
    text.textContent = r.breached ? `✕ Over the ${inr(r.limit)} loss limit` : `✓ Within the ${inr(r.limit)} loss limit`;
    const pts = document.createElement("span");
    pts.className = "pts";
    pts.textContent = `+${r.points} points`;
    verdict.replaceChildren(text, pts);
    verdict.hidden = false;

    $("lesson").textContent = lessonFor(r);
    state.score += r.points;
    state.history.push(r);
    state.price = r.end;
    drawHud();
    const last = state.history.length === MISSIONS.length;
    $("next").textContent = last ? "See your final score" : "Next month";
    $("next").hidden = false;
    $("next").focus({ preventScroll: true });
    if (!r.breached && r.points >= 75) burstCoins(verdict);
  }

  function lessonFor(r) {
    const safe = `${lotsText(gramsToLots(r.safeGrams))} (${qty(r.safeGrams)})`;
    if (r.breached) return `To be safe this month you needed at least ${safe}.`;
    if (r.hedgedGrams < r.safeGrams) return `Lucky! A bigger fall would have broken the limit. The safe minimum was ${safe}.`;
    if (r.hedgedGrams === r.safeGrams) return `Perfect: ${safe} was the smallest safe hedge.`;
    return `The smallest safe hedge was ${safe}, so you could have sold fewer lots and scored more.`;
  }

  function next() {
    state.month += 1;
    if (state.month >= MISSIONS.length) return finish();
    drawMonth();
    $("gold-plus").focus({ preventScroll: true });
  }

  function finish() {
    show("end");
    const max = MISSIONS.length * MAX_POINTS;
    const rank = rankFor(state.score, max);
    $("e-score").textContent = String(state.score);
    $("e-max").textContent = ` / ${max}`;
    $("e-rank").textContent = rank.name;
    $("e-line").textContent = rank.line;
    const stars = { "Gold bar": "★★★", "Gold coin": "★★", "Gold leaf": "★", "Gold dust": "·" };
    $("e-medal").textContent = stars[rank.name];
    $("e-rows").replaceChildren(
      ...state.history.map((h, i) => {
        const tr = document.createElement("tr");
        const cells = [MISSIONS[i].name, lotsText(h.lots), movePct(h.movePct, { signed: true }), h.paidTotal ? inr(h.paidTotal) : "—", inr(h.netChange, { signed: true }), String(h.points)];
        cells.forEach((t, j) => {
          const td = document.createElement(j === 0 ? "th" : "td");
          if (j === 0) td.scope = "row";
          td.textContent = t;
          if (j === 4 && h.breached) td.className = "bad";
          if (j === 5) td.className = h.breached ? "bad" : "good";
          tr.appendChild(td);
        });
        return tr;
      }),
    );
    const sum = (k) => Math.round(state.history.reduce((s, h) => s + h[k], 0) * 100) / 100 + 0;
    const amt = (v) => { const b = document.createElement("span"); b.className = "nw"; b.textContent = v; return b; };
    $("e-total").replaceChildren(
      `With no hedge, your gold would have changed by `, amt(inr(sum("inventoryChange"), { signed: true })),
      `. With your hedges, the net result was `, amt(inr(sum("netChange"), { signed: true })),
      `. Along the way you paid MCX `, amt(inr(sum("paidTotal"))), ` in daily MTM and received `, amt(inr(sum("receivedTotal"))), `.`,
    );
    $("again").focus({ preventScroll: true });
  }

  $("intro-vault").textContent = qty(grams);
  $("start").addEventListener("click", () => { newGame(newSeed(fixedSeed)); show("round"); drawMonth(); $("gold-plus").focus({ preventScroll: true }); });
  $("lock").addEventListener("click", lock);
  $("next").addEventListener("click", next);
  // A replay with a fixed seed would repeat the same moves; a new game gets new ones.
  $("again").addEventListener("click", () => { newGame(newSeed(fixedSeed === undefined ? undefined : fixedSeed + ++games)); show("round"); drawMonth(); $("gold-plus").focus({ preventScroll: true }); });
  show("intro");
}
