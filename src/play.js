/**
 * The "Play" tab: five months of hedging decisions. Rules live in game.js; this file only draws.
 * All text is set with textContent, never as HTML.
 */
import { goldHedge, inr, pct, qty } from "./calc.js";
import { MISSIONS, MAX_POINTS, rng, drawMove, limitFor, worstLoss, playMonth, rankFor } from "./game.js";

const $ = (id) => document.getElementById(id);
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function setChange(el, value, text) {
  el.textContent = text;
  el.classList.add("chg");
  el.classList.toggle("up", value > 0);
  el.classList.toggle("down", value < 0);
  el.classList.toggle("flat", value === 0);
}

/** A seed from the address (?seed=123, for replays and tests) or a fresh random one. */
function newSeed(fixed) {
  if (fixed !== undefined) return fixed;
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function initPlay({ quantityKg, pricePerGram, seed: fixedSeed }) {
  const slider = $("g-hedge");
  let state;
  let busy = false;
  let games = 0;

  const show = (id) => {
    for (const s of ["intro", "round", "end"]) $(s).hidden = s !== id;
  };

  function newGame(seed) {
    state = { random: rng(seed), month: 0, price: pricePerGram, score: 0, history: [] };
  }

  const mission = () => MISSIONS[state.month];
  const vaultValue = () => goldHedge({ quantityKg, pricePerGram: state.price, hedgePct: 0, movePct: 0 }).originalValue;

  function drawPips() {
    const pips = $("pips");
    pips.replaceChildren(
      ...MISSIONS.map((_, i) => {
        const li = document.createElement("li");
        const h = state.history[i];
        li.className = h ? (h.breached ? "bad" : "ok") : i === state.month ? "now" : "";
        return li;
      }),
    );
  }

  function drawHud() {
    $("hud-month").textContent = `${Math.min(state.month + 1, MISSIONS.length)} of ${MISSIONS.length}`;
    $("hud-score").textContent = String(state.score);
    $("hud-price").textContent = `${inr(state.price)}/g`;
    drawPips();
  }

  function drawMonth() {
    const m = mission();
    const value = vaultValue();
    $("m-count").textContent = `Month ${state.month + 1}`;
    $("m-name").textContent = m.name;
    $("m-brief").textContent = m.brief;
    $("m-range").textContent = `−${pct(m.range)} to +${pct(m.range)}`;
    $("m-value").textContent = inr(value);
    $("m-limit").textContent = `−${inr(limitFor(value, m.limitPct))}`;
    slider.value = "50";
    drawPreview();
    drawHud();
    $("choose").hidden = false;
    $("reveal").hidden = true;
    busy = false;
  }

  function drawPreview() {
    const m = mission();
    const value = vaultValue();
    const h = Number(slider.value);
    const limit = limitFor(value, m.limitPct);
    const worst = worstLoss(value, m.range, h);
    slider.style.setProperty("--fill", `${h}%`);
    slider.setAttribute("aria-valuetext", `${pct(h)} of the gold hedged`);
    $("g-hedge-out").textContent = pct(h);
    setChange($("p-worst"), -worst, inr(-worst, { signed: true }));
    setChange($("p-best"), worst, inr(worst, { signed: true }));
    $("p-points").textContent = `${50 + Math.round((100 - h) / 2)} points`;
    const status = $("p-status");
    if (worst <= limit) {
      status.className = "status safe";
      status.textContent = "Safe: even a full fall stays inside the board’s limit.";
    } else {
      status.className = "status risky";
      status.textContent = `Risky: a full fall would break the limit by ${inr(worst - limit)}.`;
    }
  }

  function animatePrice(from, to, done) {
    const el = $("t-price");
    if (reduceMotion()) { el.textContent = `${inr(to)}/g`; done(); return; }
    const t0 = performance.now();
    const dur = 1100;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      // A little jitter while it "trades", settling on the real number.
      const ease = 1 - (1 - k) ** 3;
      const wobble = k < 1 ? Math.sin(k * 30) * (1 - k) * Math.abs(to - from) * 0.15 : 0;
      el.textContent = k < 1 ? `${inr(Math.round(from + (to - from) * ease + wobble))}/g` : `${inr(to)}/g`;
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  }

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

  function lock() {
    if (busy) return;
    busy = true;
    const m = mission();
    const hedgePct = Number(slider.value);
    const movePct = drawMove(state.random, m.range);
    const r = playMonth({ quantityKg, pricePerGram: state.price, hedgePct, movePct, mission: m });

    $("choose").hidden = true;
    $("reveal").hidden = false;
    for (const id of ["v-inv", "v-hedge", "v-net", "v-hedge-n", "v-net-n", "lesson"]) $(id).textContent = "";
    $("t-move").textContent = "";
    $("t-move").className = "";
    const verdict = $("verdict");
    verdict.hidden = true;
    $("next").hidden = true;

    animatePrice(state.price, r.newPricePerGram, () => {
      setChange($("t-move"), movePct, pct(movePct, { signed: true }));
      setChange($("v-inv"), r.inventoryChange, inr(r.inventoryChange, { signed: true }));
      setChange($("v-hedge"), r.hedgeChange, inr(r.hedgeChange, { signed: true }));
      $("v-hedge-n").textContent = hedgePct > 0 ? `Short futures on ${qty(r.hedgedGrams)} (${pct(hedgePct)})` : "No hedge";
      setChange($("v-net"), r.netChange, inr(r.netChange, { signed: true }));
      $("v-net-n").textContent = `${r.breached ? "Beyond" : "Within"} the limit of −${inr(r.limit)}`;

      verdict.className = `verdict ${r.breached ? "lose" : "win"}`;
      const ico = document.createElement("span");
      ico.className = "ico";
      ico.textContent = r.breached ? "✕" : "✦";
      const text = document.createElement("span");
      text.textContent = r.breached ? "Limit broken. The board is not happy." : "Within the limit. The vault is safe.";
      const pts = document.createElement("span");
      pts.className = "pts gold-text";
      pts.textContent = `+${r.points}`;
      verdict.replaceChildren(ico, text, pts);
      verdict.hidden = false;

      $("lesson").textContent = lessonFor(r);
      state.score += r.points;
      state.history.push(r);
      state.price = r.newPricePerGram;
      drawHud();
      const last = state.history.length === MISSIONS.length;
      $("next").textContent = last ? "See your final score" : "Next month";
      $("next").hidden = false;
      $("next").focus({ preventScroll: true });
      if (!r.breached && r.points >= 75) burstCoins(verdict);
    });
  }

  function lessonFor(r) {
    const s = `${pct(r.safeHedge)}`;
    if (r.breached) return `To be safe whatever happened, you needed at least ${s} hedged this month.`;
    if (r.hedgePct < r.safeHedge) return `Lucky this time: a full fall would have broken the limit. ${s} was the lowest hedge that was safe in every case.`;
    if (r.hedgePct === r.safeHedge) return `Spot on: ${s} was the lowest hedge that was safe in every case.`;
    return `Safe. You could have hedged as little as ${s} and still been inside the limit in the worst case.`;
  }

  function next() {
    state.month += 1;
    if (state.month >= MISSIONS.length) return finish();
    drawMonth();
    slider.focus({ preventScroll: true });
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
        const cells = [MISSIONS[i].name, pct(h.hedgePct), pct(h.movePct, { signed: true }), inr(h.netChange, { signed: true }), String(h.points)];
        cells.forEach((t, j) => {
          const td = document.createElement(j === 0 ? "th" : "td");
          if (j === 0) td.scope = "row";
          td.textContent = t;
          if (j === 3 && h.breached) td.className = "bad";
          if (j === 4) td.className = h.breached ? "bad" : "good";
          tr.appendChild(td);
        });
        return tr;
      }),
    );
    const hedgedNet = state.history.reduce((s, h) => s + h.netChange, 0);
    const unhedged = state.history.reduce((s, h) => s + h.inventoryChange, 0);
    const round2 = (x) => Math.round(x * 100) / 100 + 0;
    const amt = (v) => { const b = document.createElement("span"); b.className = "nw"; b.textContent = v; return b; };
    $("e-total").replaceChildren(
      `Gold went from `, amt(inr(pricePerGram)), ` to `, amt(inr(state.price)),
      ` per gram. With your hedges, the vault’s net change was `, amt(inr(round2(hedgedNet), { signed: true })),
      `; with no hedge at all it would have been `, amt(inr(round2(unhedged), { signed: true })), `.`,
    );
    $("again").focus({ preventScroll: true });
  }

  $("intro-vault").textContent = qty(quantityKg * 1000);
  slider.addEventListener("input", drawPreview);
  $("start").addEventListener("click", () => { newGame(newSeed(fixedSeed)); show("round"); drawMonth(); slider.focus({ preventScroll: true }); });
  $("lock").addEventListener("click", lock);
  $("next").addEventListener("click", next);
  // A replay with a fixed seed would repeat the same moves; a new game gets new ones.
  $("again").addEventListener("click", () => { newGame(newSeed(fixedSeed === undefined ? undefined : fixedSeed + ++games)); show("round"); drawMonth(); slider.focus({ preventScroll: true }); });
  show("intro");
}
