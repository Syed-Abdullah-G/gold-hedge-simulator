# Gold hedge simulator

An illustrative, interactive calculator showing how a **short gold futures hedge** offsets changes in the value of **gold inventory**. Built to embed inside an article, so readers try it on the page without going anywhere else.

> **Illustrative only, not investment advice.** It assumes the futures price moves exactly with the gold price. It leaves out transaction costs, basis risk, margin requirements and jewellery selling margins. Inventory figures are unrealised revaluations, not profits. Hedge figures are mark-to-market changes.

## What readers can change

- Gold price movement: −20% to +20%
- Hedging coverage: 0% to 100%
- Gold inventory (kg)
- Starting gold price (₹ per gram)

## What it shows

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
npm test       # checks the maths, formatting and address parsing (Node 20+)
```

| File | What's in it |
|---|---|
| `src/calc.js` | the maths and Indian number formatting (no DOM, fully tested) |
| `src/app.js` | connects the page to the maths |
| `src/style.css` | the look, with light and dark colours |
| `test/calc.test.mjs` | the tests |
