// Checks a converted slice against Tardis book_snapshot_25 for the same day.
// It replays book.bin and compares the top 25 levels on both sides at sampled
// snapshot rows. Any difference means the conversion or the book logic is wrong.
//
//   node scripts/verify-fixture.ts                       every fixture and slice
//   node scripts/verify-fixture.ts btcusdt-2026-11-01 0000-0030
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { OrderBook } from '../packages/core/src/book.ts'
import { FIELD_AMOUNT, FIELD_FLAGS, FIELD_PRICE, FIELD_TIME, FLAG_ASK_OR_BUY, FLAG_SNAPSHOT, readRecords } from '../packages/core/src/format.ts'
import { DATA_DIR, clockMs, csvRows, download, loadManifest, toScaledPrice, type Fixture, type Slice } from './lib.ts'

const DEPTH = 25
const SAMPLES = 200

async function run(): Promise<void> {
  const [onlyFixture, onlySlice] = process.argv.slice(2)
  const fixtures = loadManifest().filter((f) => onlyFixture === undefined || f.name === onlyFixture)
  if (fixtures.length === 0) throw new Error(`no fixture named ${onlyFixture}`)
  for (const f of fixtures) {
    const slices = f.slices.filter((s) => onlySlice === undefined || s.name === onlySlice)
    if (slices.length === 0) throw new Error(`no slice named ${onlySlice}`)
    for (const slice of slices) await verify(f, slice)
  }
}

async function verify(f: Fixture, slice: Slice): Promise<void> {

  const file = readFileSync(join(DATA_DIR, f.name, slice.name, 'book.bin'))
  const { header, u32, i32, f32 } = readRecords(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
  const fromMs = clockMs(f.date, slice.from)
  const toMs = clockMs(f.date, slice.to)

  // Snapshot rows change every few ms, so pick every n-th row in the slice.
  const snapshotPath = await download(f, 'book_snapshot_25')
  const rowsInSlice = await countRows(snapshotPath, fromMs, toMs)
  const every = Math.max(1, Math.floor(rowsInSlice / SAMPLES))

  const book = new OrderBook()
  let next = 0
  let seen = 0
  let checked = 0
  let failed = 0
  for await (const row of csvRows(snapshotPath)) {
    const t = Math.floor(Number(row[2]) / 1000)
    if (t < fromMs) continue
    if (t >= toMs) break
    if (seen++ % every !== 0) continue

    // Apply every update up to and including this ms.
    const until = t - header.t0Ms
    while (next < header.count && u32[next * 4 + FIELD_TIME]! <= until) {
      const w = next * 4
      const flags = u32[w + FIELD_FLAGS]!
      book.apply(i32[w + FIELD_PRICE]!, f32[w + FIELD_AMOUNT]!, (flags & FLAG_ASK_OR_BUY) !== 0, (flags & FLAG_SNAPSHOT) !== 0)
      next++
    }

    // Columns: exchange,symbol,timestamp,local_timestamp, then for each level i
    // asks[i].price,asks[i].amount,bids[i].price,bids[i].amount.
    const problem =
      compare(book.top('asks', DEPTH), row, 4, f.priceScale, 'ask') ?? compare(book.top('bids', DEPTH), row, 6, f.priceScale, 'bid')
    checked++
    if (problem) {
      failed++
      if (failed <= 5) console.log(`  ${new Date(t).toISOString()} ${problem}`)
    }
  }

  console.log(`${f.name}/${slice.name}: ${checked - failed}/${checked} sampled snapshots match the top ${DEPTH} levels`)
  if (checked === 0 || failed > 0) process.exitCode = 1
}

function compare(levels: [number, number][], row: string[], start: number, scale: number, side: string): string | undefined {
  for (let i = 0; i < DEPTH; i++) {
    const priceText = row[start + i * 4]
    const amountText = row[start + i * 4 + 1]
    if (!priceText) {
      if (levels[i]) return `${side} level ${i} exists here but not in Tardis`
      continue
    }
    const level = levels[i]
    if (!level) return `${side} level ${i} missing, Tardis has ${priceText}`
    const price = toScaledPrice(priceText, scale)
    if (level[0] !== price) return `${side} level ${i} price ${level[0] / scale}, Tardis has ${priceText}`
    if (level[1] !== Math.fround(Number(amountText))) return `${side} level ${i} amount ${level[1]}, Tardis has ${amountText}`
  }
  return undefined
}

async function countRows(path: string, fromMs: number, toMs: number): Promise<number> {
  let n = 0
  for await (const row of csvRows(path)) {
    const t = Math.floor(Number(row[2]) / 1000)
    if (t >= toMs) break
    if (t >= fromMs) n++
  }
  return n
}

await run()
