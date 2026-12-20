# Hedge the vault: a gold hedge game and simulator

An illustrative game and calculator showing how a **short gold futures hedge** offsets changes in the value of **gold inventory**. Built to embed inside an article, so readers play it on the page without going anywhere else. It has two tabs: **Play** (the game) and **Explore the maths** (the calculator).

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

## The calculator (Explore the maths)

### What readers can change

- Gold price movement: −20% to +20%
- Hedging coverage: 0% to 100%
- Gold inventory (kg)
- Starting gold price (₹ per gram)

### What it shows

| Result | How it's worked out |
|---|---|
| Original inventory value | grams × starting price |
| Updated inventory value | grams × new price |
| Inventory gain or loss | updated − original (unrealised) |
| Hedge gain or loss | −(inventory change × hedge %), from the short futures position |
| Net financial exposure | inventory change + hedge P&L |
| Remaining unhedged exposure | unhedged grams × new price |

All amounts are shown in full Indian format (₹13,00,00,000), exact to the paisa.

**Worked example (the defaults):** 10 kg at ₹13,000/g, 70% hedged, and gold up 10%.

| | |
|---|---|
| Original inventory value | ₹13,00,00,000 |
| Updated inventory value | ₹14,30,00,000 |
| Inventory gain or loss | +₹1,30,00,000 |
| Hedge gain or loss | −₹91,00,000 |
| Net financial exposure | +₹39,00,000 |
| Remaining unhedged exposure | ₹4,29,00,000 (3 kg) |

## Setting the starting values

Add them to the address. Anything missing or out of range falls back to the defaults above.

```
https://syed-abdullah-g.github.io/gold-hedge-simulator/?kg=10&price=13000&hedge=70&move=10&title=Try%20it
```

| Parameter | Meaning | Range |
|---|---|---|
| `kg` | gold inventory in kg | above 0 |
| `price` | starting price, ₹ per gram | above 0 |
| `hedge` | hedging coverage, % | 0 to 100 |
| `move` | starting price movement, % | −20 to 20 |
| `title` | heading shown above the simulator | up to 140 characters |
| `theme` | `light` or `dark` (default: follows the reader's device) | |
| `mode` | `explore` opens on the calculator instead of the game | |
| `seed` | a whole number: the game's price moves repeat exactly (for testing or a shared challenge) | 0 to 999999999 |

`kg` and `price` also set the vault the game starts with.

## Embedding

```html
<iframe src="https://syed-abdullah-g.github.io/gold-hedge-simulator/?kg=10&price=13000&hedge=70&move=10"
        title="Gold hedge simulator" style="width:100%;height:900px;border:0" loading="lazy"
        sandbox="allow-scripts allow-same-origin"></iframe>
```

When it's inside a frame, the page sends its height to the parent page:

```js
{ type: "tiple-embed:height", height: 940 }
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
| `src/app.js` | tabs, the calculator, and the height message to the article |
| `src/play.js` | draws the game |
| `src/style.css` | the gold theme, in light and dark |
| `test/*.test.mjs` | the tests |
