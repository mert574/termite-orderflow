# Getting started

## Install

```sh
npm install termite-orderflow
```

It needs a browser with WebGL2. That is every current browser, and Safari
from 16.4.

## Draw a heatmap

The chart fills its container, so give the container a size.

```html
<div id="chart" style="width: 100%; height: 600px"></div>
```

```ts
import { buildHeatmap, createChart, readRecords } from 'termite-orderflow'

// A book file in the termite-orderflow binary format. See "Your own data".
const res = await fetch('/book.bin')
const records = readRecords(await res.arrayBuffer())

// One column per second. One row per 10 price ticks.
const heatmap = buildHeatmap(records, { columnMs: 1000, rowTicks: 10 })

const chart = createChart(document.getElementById('chart')!)
chart.setHeatmap(heatmap)
```

`rowTicks` is in scaled price units. With a price scale of 10 (a 0.1 tick),
`rowTicks: 10` makes each row 1.0 in price.

The chart redraws on resize. Call `chart.destroy()` when you remove it. That
frees the GPU resources and removes the canvas.

## Colors

```ts
createChart(el, { gamma: 0.5, colorQuantile: 0.99 })
```

`colorQuantile` picks which size gets full color. 0.995 means the biggest 0.5%
of cells are white, so one huge wall does not make the rest dark. `gamma`
below 1 makes thin levels brighter.
