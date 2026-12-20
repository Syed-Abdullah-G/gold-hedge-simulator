/**
 * Wires the page to the maths. Runs standalone or inside an <iframe> on an article:
 * - starting values come from the address (?kg=10&price=13000&hedge=70&move=10&title=…&theme=…&mode=explore)
 * - two tabs: "Play" (the game, play.js) and "Explore the maths" (the calculator, below)
 * - when framed, it tells the parent page its height so the frame never needs a scrollbar.
 * All text is set with textContent, never as HTML.
 */
import { goldHedge, inr, LIMITS, parseAmount, pct, qty, readParams } from "./calc.js";
import { initPlay } from "./play.js";

const $ = (id) => document.getElementById(id);
const start = readParams(location.search);
const embedded = window.parent !== window;
if (embedded) document.documentElement.classList.add("embedded");
if (start.theme !== "auto") document.documentElement.dataset.theme = start.theme;
if (start.title) { $("sim-title").textContent = start.title; document.title = `${start.title} — illustrative`; }

/* ───── Tabs ───── */
const tabs = [["tab-play", "panel-play"], ["tab-explore", "panel-explore"]];
function selectTab(tabId, { focus = false } = {}) {
  for (const [t, p] of tabs) {
    const on = t === tabId;
    $(t).setAttribute("aria-selected", String(on));
    $(t).tabIndex = on ? 0 : -1;
    $(p).hidden = !on;
  }
  if (focus) $(tabId).focus({ preventScroll: true });
}
for (const [t] of tabs) {
  $(t).addEventListener("click", () => selectTab(t));
  $(t).addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = tabs.findIndex(([id]) => id === t);
    selectTab(tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length][0], { focus: true });
  });
}
$("to-explore").addEventListener("click", () => selectTab("tab-explore", { focus: true }));
const q = new URLSearchParams(location.search);
selectTab(q.get("mode") === "explore" ? "tab-explore" : "tab-play");
const seed = /^\d{1,9}$/.test(q.get("seed") ?? "") ? Number(q.get("seed")) : undefined;
initPlay({ quantityKg: start.quantityKg, pricePerGram: start.pricePerGram, seed });

/** Gold fill on the slider track, up to the handle. */
function fill(el) {
  const min = Number(el.min), max = Number(el.max);
  el.style.setProperty("--fill", `${((Number(el.value) - min) / (max - min)) * 100}%`);
}

const els = { move: $("move"), hedge: $("hedge"), kg: $("kg"), price: $("price") };
let last = { kg: start.quantityKg, price: start.pricePerGram };

function setChange(el, value, text) {
  el.textContent = text;
  el.classList.add("chg");
  el.classList.toggle("up", value > 0);
  el.classList.toggle("down", value < 0);
  el.classList.toggle("flat", value === 0);
}

function setBar(el, value, max) {
  el.style.width = `${max > 0 ? (Math.abs(value) / max) * 50 : 0}%`;
  el.className = value >= 0 ? "up" : "down";
}

function validate(el, errEl, value, { min, max }) {
  const ok = Number.isFinite(value) && value >= min && value <= max;
  el.setAttribute("aria-invalid", String(!ok));
  errEl.hidden = ok;
  return ok;
}

function render() {
  const move = Number(els.move.value);
  const hedge = Number(els.hedge.value);
  const kg = parseAmount(els.kg.value);
  const price = parseAmount(els.price.value);
  const kgOk = validate(els.kg, $("kg-err"), kg, LIMITS.quantityKg);
  const priceOk = validate(els.price, $("price-err"), price, LIMITS.pricePerGram);
  // While a box holds something invalid, keep showing results for the last good values.
  if (kgOk && priceOk) last = { kg, price };

  const r = goldHedge({ quantityKg: last.kg, pricePerGram: last.price, hedgePct: hedge, movePct: move });

  fill(els.move);
  fill(els.hedge);
  setChange($("move-out"), move, pct(move, { signed: true }));
  $("hedge-out").textContent = pct(hedge);
  const direction = move > 0 ? `rises ${pct(move)}` : move < 0 ? `falls ${pct(-move)}` : "is unchanged";
  $("summary").textContent = `Gold ${direction}, from ${inr(last.price)} to ${inr(r.newPricePerGram)} per gram.`;

  $("r-orig").textContent = inr(r.originalValue);
  $("n-orig").textContent = `${qty(r.grams)} × ${inr(last.price)}/g`;
  $("r-upd").textContent = inr(r.updatedValue);
  $("n-upd").textContent = `at ${inr(r.newPricePerGram)}/g`;
  setChange($("r-inv"), r.inventoryChange, inr(r.inventoryChange, { signed: true }));
  setChange($("r-hedge"), r.hedgeChange, inr(r.hedgeChange, { signed: true }));
  $("n-hedge").textContent = hedge > 0 ? `Short futures on ${qty(r.hedgedGrams)} (${pct(hedge)}), mark-to-market` : "No hedge";
  setChange($("r-net"), r.netChange, inr(r.netChange, { signed: true }));
  $("r-unh").textContent = inr(r.unhedgedValue);
  $("n-unh").textContent = `${qty(r.unhedgedGrams)} not hedged, at the new price`;

  const max = Math.max(Math.abs(r.inventoryChange), Math.abs(r.hedgeChange), Math.abs(r.netChange));
  setBar($("b-inv"), r.inventoryChange, max);
  setBar($("b-hedge"), r.hedgeChange, max);
  setBar($("b-net"), r.netChange, max);

  const changed = move !== start.movePct || hedge !== start.hedgePct || els.kg.value !== String(start.quantityKg) || els.price.value !== String(start.pricePerGram);
  $("reset").hidden = !changed;
}

function reset() {
  els.move.value = String(start.movePct);
  els.hedge.value = String(start.hedgePct);
  els.kg.value = String(start.quantityKg);
  els.price.value = String(start.pricePerGram);
  render();
}

for (const el of Object.values(els)) el.addEventListener("input", render);
$("reset").addEventListener("click", reset);
els.move.addEventListener("input", () => els.move.setAttribute("aria-valuetext", `${pct(Number(els.move.value), { signed: true })} change in the gold price`));
els.hedge.addEventListener("input", () => els.hedge.setAttribute("aria-valuetext", `${pct(Number(els.hedge.value))} of the inventory hedged`));
reset();

// Tell the article page how tall we are (it sizes the frame to fit). Height is not sensitive.
if (embedded) {
  let sent = 0;
  const report = () => {
    const h = Math.ceil(document.documentElement.getBoundingClientRect().height);
    if (h !== sent) { sent = h; window.parent.postMessage({ type: "tiple-embed:height", height: h }, "*"); }
  };
  new ResizeObserver(report).observe(document.documentElement);
  report();
}
