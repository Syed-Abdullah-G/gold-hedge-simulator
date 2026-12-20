# Hedge the vault: a gold hedging game

An illustrative game showing how a **short gold futures hedge** offsets changes in the value of **gold inventory**. Built to embed inside an article, so readers play it on the page without going anywhere else.

## The game

You run the treasury of a jewellery business holding gold. There are five months, each with a brief: how far gold could move, and the board's **limit on net loss** (a share of what the gold is worth that month).

| Month | Gold could move | Limit on net loss |
|---|---|---|
| A quiet month | ±4% | 1.5% of the vault |
| Budget day | ±8% | 2.5% |
| Wedding season | ±6% | 2% |
| Rate decision | ±12% | 3.5% |
| Global shock | ±20% | 4% |

Each month you choose a hedge (0–100%) and lock it in. While you choose, the page shows the net result if gold moved the full range either way. Then that month's move is drawn at random, anywhere inside the range in 0.5% steps, and the next month starts from the new price.

- **Net loss beyond the limit:** 0 points.
- **Within the limit:** 50 points, plus up to 50 more for the share left unhedged (50 + (100 − hedge%) ÷ 2, rounded).

The highest safe score comes from hedging just enough. After each month the game shows the lowest hedge that would have been safe whatever happened. At the end you get a score out of 500 and a rank: Gold bar (80%+), Gold coin (60%+), Gold leaf (40%+) or Gold dust. The recap compares your net change with what having no hedge at all would have produced.

Points are a game score, not money. The price moves are random, not forecasts.

> **Illustrative only, not investment advice.** It assumes the futures price moves exactly with the gold price. It leaves out transaction costs, basis risk, margin requirements and jewellery selling margins. Inventory figures are unrealised revaluations, not profits. Hedge figures are mark-to-market changes.

## The maths

For each month, with the vault's grams, the price at the start of the month and the hedge %:

| Result | How it's worked out |
|---|---|
| Your gold | grams × start price × move % (an unrealised revaluation) |
| Your hedge | −(your gold's change × hedge %), from a short futures position |
| Net result | your gold + your hedge |
| Loss limit | the month's limit % × what the gold is worth at the start |
| Smallest safe hedge | the lowest whole % where a full fall still loses no more than the limit |

Example: 10 kg at ₹13,000/g is worth ₹13,00,00,000. In "A quiet month" the limit is 1.5%, so ₹19,50,000. If you hedge 62% and gold rises 4%, your gold gains ₹52,00,000, your hedge loses ₹32,24,000, and the net result is +₹19,76,000. A 4% fall at 62% would lose ₹19,76,000, which is over the limit, so the smallest safe hedge is 63%.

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
| `src/game.js` | the game's rules: months, random moves, limits, points, ranks (no DOM, fully tested) |
| `src/app.js` | starts the game and sends the height message to the article |
| `src/play.js` | draws the game |
| `src/style.css` | the gold theme, in light and dark |
| `test/*.test.mjs` | the tests |
