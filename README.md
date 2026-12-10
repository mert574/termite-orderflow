# termite-orderflow

Order book heatmaps for the browser. MIT, WebGL2, zero dependencies.

The order book over time, drawn as an image. Every price level gets a color
for the size resting there. Big orders turn into bright lines and you watch
price run into them, eat them or bounce.

It's early. Heatmap and bid/ask lines work. Trades, candles and footprint come
next ([roadmap](docs/roadmap.md)).

## Try it

```sh
pnpm install
pnpm fixtures   # downloads test data
pnpm dev        # localhost:5173
```

Needs Node 22.18+. Open `?slice=1800-1830` for the evening slice.

## Use it

Not on npm yet. The API looks like this:

```ts
import { buildHeatmap, createChart, readRecords } from 'termite-orderflow'

const records = readRecords(await (await fetch('/book.bin')).arrayBuffer())
const chart = createChart(document.getElementById('chart')!)
chart.setHeatmap(buildHeatmap(records, { columnMs: 1000, rowTicks: 10 }))
```

Your data goes in as a small [binary format](apps/docs/guide/data.md). Coding
agents can read the docs through the `termite-orderflow-mcp` server.

## About the data

Test data comes from [Tardis](https://tardis.dev), which gives the first day of
each month away for free. Their license doesn't allow sharing it, so none of it
is in this repo. `pnpm fixtures` downloads your own copy.

## Working on it

Start with [AGENTS.md](AGENTS.md). Design notes and decisions are in
[docs](docs). Before a change goes in, `pnpm typecheck`, `pnpm test` and
`pnpm build` pass.
