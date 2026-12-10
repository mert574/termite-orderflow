// Downloads Tardis CSV files to fixtures/tardis and converts them to the binary
// fixture format in fixtures/data. Files already there are used as they are,
// so a machine without internet works when those folders are copied in.
//
//   node scripts/fixtures.ts           every fixture and slice in fixtures/fixtures.json
//   node scripts/fixtures.ts --full    also write the whole day (about 1.2GB per fixture)
//   node scripts/fixtures.ts --only btcusdt-2026-11-01
//   node scripts/fixtures.ts --force   convert again even when the output is there
//
// Each slice starts with a snapshot of the book at the slice start, so a reader
// never needs the earlier part of the day.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { OrderBook } from '../packages/core/src/book.ts'
import { FLAG_ASK_OR_BUY, FLAG_SNAPSHOT, KIND_BOOK, KIND_TRADES } from '../packages/core/src/format.ts'
import { DATA_DIR, RecordWriter, clockMs, csvRows, dayStartMs, download, loadManifest, toScaledPrice, type Fixture } from './lib.ts'

const DAY_MS = 86_400_000
// The day files start with a snapshot a few ms before midnight, so the full
// day output starts a minute early and ends a minute late.
const DAY_MARGIN_MS = 60_000

interface Window {
  name: string
  fromMs: number
  toMs: number
}

interface Output {
  window: Window
  writer: RecordWriter
  started: boolean
  closed: boolean
  raised: number
}

function windows(f: Fixture, full: boolean): Window[] {
  const list = f.slices.map((s) => ({ name: s.name, fromMs: clockMs(f.date, s.from), toMs: clockMs(f.date, s.to) }))
  if (full) {
    const start = dayStartMs(f.date)
    list.push({ name: 'day', fromMs: start - DAY_MARGIN_MS, toMs: start + DAY_MS + DAY_MARGIN_MS })
  }
  return list
}

function open(f: Fixture, w: Window, file: string, kind: typeof KIND_BOOK | typeof KIND_TRADES): Output {
  const writer = new RecordWriter(join(DATA_DIR, f.name, w.name, file), kind, f.priceScale, w.fromMs)
  return { window: w, writer, started: false, closed: false, raised: 0 }
}

function close(out: Output): void {
  if (out.closed) return
  out.writer.close()
  out.closed = true
}

function usToMs(text: string): number {
  return Math.floor(Number(text) / 1000)
}

async function convertBook(f: Fixture, path: string, list: Window[]): Promise<Output[]> {
  const outs = list.map((w) => open(f, w, 'book.bin', KIND_BOOK))
  const book = new OrderBook()
  let rows = 0
  // Columns: exchange,symbol,timestamp,local_timestamp,is_snapshot,side,price,amount
  for await (const row of csvRows(path)) {
    rows++
    const t = usToMs(row[2]!)
    const isSnapshot = row[4] === 'true'
    const isAsk = row[5] === 'ask'
    const price = toScaledPrice(row[6]!, f.priceScale)
    const amount = Number(row[7])
    const startsNewSnapshot = isSnapshot && !book.snapshotting

    for (const out of outs) {
      if (out.closed) continue
      if (t >= out.window.toMs) {
        close(out)
        continue
      }
      if (t < out.window.fromMs) continue
      if (!out.started) {
        out.started = true
        // A snapshot that starts right here replaces the book anyway.
        if (!startsNewSnapshot) writeBookSnapshot(out, book)
      }
      if (out.writer.push(t, price, amount, (isAsk ? FLAG_ASK_OR_BUY : 0) | (isSnapshot ? FLAG_SNAPSHOT : 0))) out.raised++
    }
    book.apply(price, amount, isAsk, isSnapshot)
    if (rows % 5_000_000 === 0) console.log(`  book ${rows / 1_000_000}M rows`)
    if (outs.every((o) => o.closed)) break
  }
  outs.forEach(close)
  return outs
}

function writeBookSnapshot(out: Output, book: OrderBook): void {
  const t = out.window.fromMs
  for (const [price, amount] of book.bids) out.writer.push(t, price, amount, FLAG_SNAPSHOT)
  for (const [price, amount] of book.asks) out.writer.push(t, price, amount, FLAG_SNAPSHOT | FLAG_ASK_OR_BUY)
}

async function convertTrades(f: Fixture, path: string, list: Window[]): Promise<Output[]> {
  const outs = list.map((w) => open(f, w, 'trades.bin', KIND_TRADES))
  // Columns: exchange,symbol,timestamp,local_timestamp,id,side,price,amount
  for await (const row of csvRows(path)) {
    const t = usToMs(row[2]!)
    const flags = row[5] === 'buy' ? FLAG_ASK_OR_BUY : 0
    const price = toScaledPrice(row[6]!, f.priceScale)
    const amount = Number(row[7])
    for (const out of outs) {
      if (out.closed || t < out.window.fromMs) continue
      if (t >= out.window.toMs) {
        close(out)
        continue
      }
      if (out.writer.push(t, price, amount, flags)) out.raised++
    }
    if (outs.every((o) => o.closed)) break
  }
  outs.forEach(close)
  return outs
}

function converted(f: Fixture, w: Window): boolean {
  const path = join(DATA_DIR, f.name, w.name, 'meta.json')
  if (!existsSync(path)) return false
  const meta = JSON.parse(readFileSync(path, 'utf8')) as { fromMs?: number; toMs?: number; priceScale?: number }
  return meta.fromMs === w.fromMs && meta.toMs === w.toMs && meta.priceScale === f.priceScale
}

async function run(): Promise<void> {
  const args = process.argv.slice(2)
  const full = args.includes('--full')
  const force = args.includes('--force')
  const onlyAt = args.indexOf('--only')
  const only = onlyAt >= 0 ? args[onlyAt + 1] : undefined
  const fixtures = loadManifest().filter((f) => only === undefined || f.name === only)
  if (fixtures.length === 0) throw new Error(`no fixture named ${only}`)

  for (const f of fixtures) {
    const started = performance.now()
    // A slice whose meta.json matches is done. meta.json is written last, so a
    // stopped run never leaves a slice that looks done.
    const list = windows(f, full).filter((w) => force || !converted(f, w))
    if (list.length === 0) {
      console.log(`${f.name}: up to date`)
      continue
    }
    const [bookPath, tradesPath] = await Promise.all([download(f, 'incremental_book_L2'), download(f, 'trades')])
    console.log(`convert ${f.name}`)
    const [books, trades] = await Promise.all([convertBook(f, bookPath, list), convertTrades(f, tradesPath, list)])

    list.forEach((w, i) => {
      const b = books[i]!
      const t = trades[i]!
      const meta = {
        source: 'tardis.dev',
        exchange: f.exchange,
        symbol: f.symbol,
        date: f.date,
        priceScale: f.priceScale,
        fromMs: w.fromMs,
        toMs: w.toMs,
        book: { file: 'book.bin', records: b.writer.count, timesRaised: b.raised },
        trades: { file: 'trades.bin', records: t.writer.count, timesRaised: t.raised },
      }
      writeFileSync(join(DATA_DIR, f.name, w.name, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`)
      console.log(`  ${w.name}: ${b.writer.count} book, ${t.writer.count} trades, times raised ${b.raised}/${t.raised}`)
    })
    console.log(`  done in ${((performance.now() - started) / 1000).toFixed(1)}s`)
  }
}

await run()
