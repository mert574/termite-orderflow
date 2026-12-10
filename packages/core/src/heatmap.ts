import { OrderBook } from './book.ts'
import { FIELD_AMOUNT, FIELD_FLAGS, FIELD_PRICE, FIELD_TIME, FLAG_ASK_OR_BUY, FLAG_SNAPSHOT, KIND_BOOK, type Records } from './format.ts'

export interface HeatmapOptions {
  // Width of one column in ms.
  columnMs: number
  // Height of one row in price ticks (scaled price units).
  rowTicks: number
  // Extra price room above the highest ask and below the lowest bid, as a
  // fraction of the mid price.
  padding?: number
}

// Resting size per time column and price row, sampled from book updates.
export interface Heatmap {
  cols: number
  rows: number
  // Row-major, rows * cols. Row 0 is the lowest price.
  grid: Float32Array
  t0Ms: number
  columnMs: number
  priceScale: number
  // Scaled price at the bottom edge of row 0.
  priceMin: number
  rowTicks: number
  // Best bid and ask per column in scaled price, NaN when that side is empty.
  bestBid: Float32Array
  bestAsk: Float32Array
}

// Replays the book and takes its state at the end of every column.
function sample(records: Records, columnMs: number, onColumn: (col: number, book: OrderBook) => void): number {
  const { header, u32, i32, f32 } = records
  if (header.kind !== KIND_BOOK) throw new Error('heatmap needs a book file')
  const lastTime = header.count > 0 ? u32[(header.count - 1) * 4 + FIELD_TIME]! : 0
  const cols = Math.floor(lastTime / columnMs) + 1
  const book = new OrderBook()
  let next = 0
  for (let col = 0; col < cols; col++) {
    const end = (col + 1) * columnMs
    while (next < header.count && u32[next * 4 + FIELD_TIME]! < end) {
      const w = next * 4
      const flags = u32[w + FIELD_FLAGS]!
      book.apply(i32[w + FIELD_PRICE]!, f32[w + FIELD_AMOUNT]!, (flags & FLAG_ASK_OR_BUY) !== 0, (flags & FLAG_SNAPSHOT) !== 0)
      next++
    }
    onColumn(col, book)
  }
  return cols
}

export function buildHeatmap(records: Records, options: HeatmapOptions): Heatmap {
  const { columnMs, rowTicks, padding = 0.002 } = options

  // First pass finds the price range the best bid and ask move through.
  const bids: number[] = []
  const asks: number[] = []
  const cols = sample(records, columnMs, (col, book) => {
    bids[col] = book.bestBid() ?? NaN
    asks[col] = book.bestAsk() ?? NaN
  })
  let low = Infinity
  let high = -Infinity
  for (const price of bids) if (price < low) low = price
  for (const price of asks) if (price > high) high = price
  if (!Number.isFinite(low) || !Number.isFinite(high)) throw new Error('the book has no bids or asks')
  const pad = ((low + high) / 2) * padding
  const priceMin = Math.floor((low - pad) / rowTicks) * rowTicks
  const rows = Math.ceil((high + pad - priceMin) / rowTicks)

  // Second pass adds every level inside that range to its cell.
  const grid = new Float32Array(rows * cols)
  sample(records, columnMs, (col, book) => {
    for (const side of [book.bids, book.asks]) {
      for (const [price, amount] of side) {
        const row = Math.floor((price - priceMin) / rowTicks)
        if (row >= 0 && row < rows) grid[row * cols + col]! += amount
      }
    }
  })

  return {
    cols,
    rows,
    grid,
    t0Ms: records.header.t0Ms,
    columnMs,
    priceScale: records.header.priceScale,
    priceMin,
    rowTicks,
    bestBid: Float32Array.from(bids),
    bestAsk: Float32Array.from(asks),
  }
}

// The value at the given quantile of the non-empty cells. Used to pick the
// value that maps to full color, so one huge wall does not make the rest dark.
export function quantile(grid: Float32Array, q: number): number {
  const values = grid.filter((v) => v > 0).sort()
  if (values.length === 0) return 1
  return values[Math.min(values.length - 1, Math.floor(q * values.length))]!
}
