# Hedge the vault: a gold hedging game

An illustrative game showing how a **short MCX gold futures hedge**, settled daily (mark-to-market), offsets changes in the value of **gold inventory**. Built to embed inside an article, so readers play it on the page without going anywhere else.

## The game

You run the treasury of a jewellery business holding gold. There are five months, each with a brief: how far gold could move, and the board's **limit on net loss** (a share of what the gold is worth that month).

| Month | Gold could move | Limit on net loss |
|---|---|---|
| A quiet month | ±4% | 1.5% of the vault |
| Budget day | ±8% | 2.5% |
| Wedding season | ±6% | 2% |
| Rate decision | ±12% | 3.5% |
| Global shock | ±20% | 4% |

Each month you hedge by **selling MCX gold futures**: **GOLD** (1 kg a lot) and **GOLD Mini** (100 g a lot), up to the gold you hold. Prices are quoted in ₹ per 10 g, in whole rupees. While you choose, the page shows what a full fall would cost you against the limit.

Then the month plays out over **20 trading days**. The month's overall move is drawn at random inside the range (in 0.5% steps), and the days wander around a straight line to it. The futures are **settled in cash every day (mark-to-market)**: a short position pays MCX on days gold rises and receives on days it falls. The result shows a price chart with daily MTM bars, the totals paid and received, the biggest single-day payment, and the next month starts from the new price.

- **Net loss beyond the limit (at month end):** 0 points.
- **Within the limit:** 50 points, plus up to 50 more for the share left unhedged (50 + (100 − hedge%) ÷ 2, rounded).

The highest safe score comes from selling just enough lots. After each month the game shows the smallest safe hedge in lots. At the end you get a score out of 500 and a rank: Gold bar (80%+), Gold coin (60%+), Gold leaf (40%+) or Gold dust. The recap compares your net result with having no hedge at all, and totals the MTM paid and received.

Points are a game score, not money. The price moves are random, not forecasts. Initial margin isn't modelled, and the futures are assumed to settle at the same price as the gold.

## The maths

For each month, with the vault's grams (g), the hedged grams (h, from the lots) and daily prices P₀ … P₂₀ (₹ per 10 g):

| Result | How it's worked out |
|---|---|
| Your gold | g × (P₂₀ − P₀) ÷ 10 (an unrealised revaluation) |
| Day d's MTM | −h × (P_d − P_d−1) ÷ 10 (negative: you pay MCX; positive: MCX pays you) |
| Futures MTM | the sum of the 20 days, which equals −h × (P₂₀ − P₀) ÷ 10 |
| Net result | your gold + futures MTM |
| Loss limit | the month's limit % × g × P₀ ÷ 10 |
| Smallest safe hedge | the fewest 100 g lots for which a full fall loses no more than the limit |

Example: 10 kg at ₹1,30,000 per 10 g is worth ₹13,00,00,000. In "A quiet month" the limit is 1.5%, so ₹19,50,000. Sell 6 GOLD + 2 GOLD Mini (6.2 kg), and say gold ends 4% up at ₹1,35,200: your gold gains ₹52,00,000, the futures MTM totals −₹32,24,000 over the month, and the net result is +₹19,76,000. A 4% fall with 6.2 kg hedged would lose ₹19,76,000, over the limit, so the smallest safe hedge is 6 GOLD + 3 GOLD Mini (6.3 kg).

## Setting the starting values

Add them to the address. Anything missing or out of range falls back to the defaults (10 kg at ₹13,000 per gram).

```
https://syed-abdullah-g.github.io/gold-hedge-simulator/?kg=10&price=13000&title=Try%20it
```

| Parameter | Meaning | Range |
|---|---|---|
| `kg` | gold inventory in kg | above 0 |
| `price` | starting price, ₹ per gram (shown per 10 g, as on MCX) | above 0 |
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
| `src/game.js` | the game's rules: months, random moves, limits, points, ranks (no DOM, fully tested) |
| `src/app.js` | starts the game and sends the height message to the article |
| `src/play.js` | draws the game |
| `src/style.css` | the gold theme, in light and dark |
| `test/*.test.mjs` | the tests |
