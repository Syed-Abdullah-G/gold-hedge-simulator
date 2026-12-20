# Hedge the vault: a gold hedging game

An illustrative game showing how a **short MCX gold futures hedge**, settled daily (mark-to-market), offsets changes in the value of **gold inventory**. Built to embed inside an article, so readers play it on the page without going anywhere else.

## The game

Your company holds gold (10 kg at ₹13,000 a gram by default, worth ₹13,00,00,000). The game plays **one month**, the "Budget month": gold could move up to **±8%**, and the board's **limit on net loss** is **2.5%** of what the gold is worth (₹32,50,000 by default).

You hedge by **selling MCX gold futures**: **GOLD** (1 kg a lot) and **GOLD Mini** (100 g a lot), up to the gold you hold. While you choose, the page shows what a full 8% fall would cost you against the limit.

Then the month plays out over **20 trading days**. Its overall move is drawn at random inside ±8% (in 0.5% steps), and the days wander around a straight line to it. The futures are **settled in cash every day (mark-to-market)**: a short position pays MCX on days gold rises and receives on days it falls. The result shows a price chart with daily MTM bars, the totals paid and received, and the net result.

- **Net loss beyond the limit:** 0 points out of 100.
- **Within the limit:** 50 points, plus up to 50 more for the share left unhedged (50 + (100 − hedge%) ÷ 2, rounded).

The best safe score comes from selling just enough lots; with the defaults that's 6 GOLD + 9 GOLD Mini (6.9 kg). After the month the game shows the smallest safe hedge, and **Play again** starts a fresh month.

Prices are shown per gram. (The maths works in whole rupees per 10 g, MCX's price step, so every amount is exact.) Points are a game score, not money. The price moves are random, not forecasts. Initial margin isn't modelled, and the futures are assumed to settle at the same price as the gold.

## The maths

For the month, with the vault's grams (g), the hedged grams (h, from the lots) and daily prices per gram p₀ … p₂₀:

| Result | How it's worked out |
|---|---|
| Your gold | g × (p₂₀ − p₀) (an unrealised revaluation) |
| Day d's MTM | −h × (p_d − p_d−1) (negative: you pay MCX; positive: MCX pays you) |
| Futures MTM | the sum of the 20 days, which equals −h × (p₂₀ − p₀) |
| Net result | your gold + futures MTM |
| Loss limit | 2.5% × g × p₀ |
| Smallest safe hedge | the fewest 100 g lots for which an 8% fall loses no more than the limit |

Example: 10 kg at ₹13,000 a gram is worth ₹13,00,00,000, so the limit is ₹32,50,000. Sell 6 GOLD + 9 GOLD Mini (6.9 kg), and say gold ends the month 8% up at ₹14,040: your gold gains ₹1,04,00,000, the futures MTM totals −₹71,76,000, and the net result is +₹32,24,000. An 8% fall would lose ₹32,24,000, within the limit. With 6.8 kg it would lose ₹33,28,000, over the limit, so 6.9 kg is the smallest safe hedge.

## Setting the starting values

Add them to the address. Anything missing or out of range falls back to the defaults (10 kg at ₹13,000 per gram).

```
https://syed-abdullah-g.github.io/gold-hedge-simulator/?kg=10&price=13000&title=Try%20it
```

| Parameter | Meaning | Range |
|---|---|---|
| `kg` | gold inventory in kg | above 0 |
| `price` | starting price, ₹ per gram | above 0 |
| `title` | heading shown at the top | up to 140 characters |
| `theme` | `light` or `dark` (default: follows the reader's device) | |
| `seed` | a whole number: the game's price moves repeat exactly (for testing or a shared challenge) | 0 to 999999999 |


## Embedding

```html
<iframe src="https://syed-abdullah-g.github.io/gold-hedge-simulator/?kg=10&price=13000"
        title="Hedge the vault" style="width:100%;height:700px;border:0" loading="lazy"
        sandbox="allow-scripts allow-same-origin"></iframe>
```

When it's inside a frame, the page sends its height to the parent page:

```js
{ type: "tiple-embed:height", height: 700 }
```

The parent can resize the frame to that height so it never needs its own scrollbar. The page is plain HTML, CSS and JavaScript. It has no dependencies, no trackers and no network requests, and its own content security policy only allows its own files.

## Developing

```sh
npm start      # serves it at http://localhost:8080
npm test       # checks the maths, the game rules, formatting and address parsing (Node 20+)
```

| File | What's in it |
|---|---|
| `src/calc.js` | the maths and Indian number formatting (no DOM, fully tested) |
| `src/game.js` | the game's rules: MCX lots, daily prices and MTM, the limit and points (no DOM, fully tested) |
| `src/app.js` | starts the game and sends the height message to the article |
| `src/play.js` | draws the game and the chart |
| `src/style.css` | the gold theme, in light and dark |
| `test/*.test.mjs` | the tests |
