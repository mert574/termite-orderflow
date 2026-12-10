# API

Everything is exported from `termite-orderflow`.

## createChart

```ts
function createChart(container: HTMLElement, options?: ChartOptions): Chart
```

Adds a canvas that fills `container` and draws with WebGL2. Throws when the
browser has no WebGL2.

```ts
interface ChartOptions {
  background?: [r: number, g: number, b: number] // 0 to 1, default dark navy
  colorQuantile?: number // default 0.995
  gamma?: number // default 0.6
}

interface Chart {
  readonly canvas: HTMLCanvasElement
  setHeatmap(heatmap: Heatmap): void
  destroy(): void
}
```

`setHeatmap` throws when the heatmap is bigger than the GPU texture limit
(often 8192 or 16384 per side). Use bigger `columnMs` or `rowTicks` to make it
smaller.

## buildHeatmap

```ts
function buildHeatmap(records: Records, options: HeatmapOptions): Heatmap
```

Replays a book file and samples it at the end of every column.

```ts
interface HeatmapOptions {
  columnMs: number // column width in ms
  rowTicks: number // row height in scaled price units
  padding?: number // room above and below the best ask and bid, as a share of mid price. Default 0.002
}

interface Heatmap {
  cols: number
  rows: number
  grid: Float32Array // rows * cols, row 0 is the lowest price
  t0Ms: number
  columnMs: number
  priceScale: number
  priceMin: number // scaled price at the bottom of row 0
  rowTicks: number
  bestBid: Float32Array // per column, scaled price, NaN when empty
  bestAsk: Float32Array
}
```

The price of row `r` is `(priceMin + r * rowTicks) / priceScale`. The time of
column `c` is `t0Ms + c * columnMs`.

## readRecords

```ts
function readRecords(buffer: ArrayBuffer): Records

interface Records {
  header: Header
  u32: Uint32Array
  i32: Int32Array
  f32: Float32Array
}
```

Reads a file in the [binary format](/guide/data) without copying. All three
views cover the same bytes. Record `i` starts at index `i * 4`. Read time and
flags from `u32`, price from `i32` and amount from `f32`, at the offsets
`FIELD_TIME`, `FIELD_PRICE`, `FIELD_AMOUNT` and `FIELD_FLAGS`.

Throws when the magic value, version or size is wrong.

## OrderBook

```ts
class OrderBook {
  readonly bids: Map<number, number> // scaled price to amount
  readonly asks: Map<number, number>
  apply(price: number, amount: number, isAsk: boolean, isSnapshot: boolean): void
  bestBid(): number | undefined
  bestAsk(): number | undefined
  top(side: 'bids' | 'asks', depth: number): [price: number, amount: number][]
}
```

An order book you can feed updates yourself. Amount 0 removes a level.

## Format helpers

`writeHeader`, `readHeader`, `HEADER_BYTES`, `RECORD_BYTES`, `KIND_BOOK`,
`KIND_TRADES`, `FLAG_ASK_OR_BUY`, `FLAG_SNAPSHOT`. See
[Your own data](/guide/data).
