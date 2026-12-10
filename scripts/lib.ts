import { createReadStream, createWriteStream, existsSync, mkdirSync, closeSync, openSync, renameSync, writeSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as NodeReadableStream } from 'node:stream/web'
import { createGunzip } from 'node:zlib'
import { HEADER_BYTES, RECORD_BYTES, writeHeader, type Kind } from '../packages/core/src/format.ts'

export const ROOT = join(import.meta.dirname, '..')
// Raw Tardis downloads. Both folders are gitignored. To work without internet,
// copy them in from another machine. The scripts use whatever is already there.
export const CACHE_DIR = join(ROOT, 'fixtures/tardis')
// Converted binary files, what the demo and tests read.
export const DATA_DIR = join(ROOT, 'fixtures/data')

export interface Slice {
  name: string
  from: string // HH:MM in UTC
  to: string
}

export interface Fixture {
  name: string
  exchange: string
  symbol: string
  date: string // YYYY-MM-DD, Tardis only serves the 1st of each month for free
  priceScale: number
  slices: Slice[]
}

export function loadManifest(): Fixture[] {
  return JSON.parse(readFileSync(join(ROOT, 'fixtures/fixtures.json'), 'utf8')) as Fixture[]
}

export type DataType = 'incremental_book_L2' | 'trades' | 'book_snapshot_25'

export function cachePath(f: Fixture, type: DataType): string {
  return join(CACHE_DIR, f.exchange, type, f.date, `${f.symbol}.csv.gz`)
}

// Uses the file in CACHE_DIR when it is there, else downloads it once. A
// partial file from a stopped run is never used because we write to .part and
// rename at the end.
export async function download(f: Fixture, type: DataType): Promise<string> {
  const path = cachePath(f, type)
  if (existsSync(path)) return path
  const [y, m, d] = f.date.split('-')
  const url = `https://datasets.tardis.dev/v1/${f.exchange}/${type}/${y}/${m}/${d}/${f.symbol}.csv.gz`
  mkdirSync(dirname(path), { recursive: true })
  console.log(`download ${url}`)
  const offlineHint = `Without internet, download it elsewhere and put it at ${relative(ROOT, path)}`
  let res: Response
  try {
    res = await fetch(url)
  } catch (error) {
    throw new Error(`can't reach ${url}. ${offlineHint}`, { cause: error })
  }
  if (!res.ok || !res.body) throw new Error(`download failed with ${res.status}: ${url}. ${offlineHint}`)
  // The DOM lib and @types/node each declare ReadableStream. They are the same at runtime.
  await pipeline(Readable.fromWeb(res.body as NodeReadableStream), createWriteStream(`${path}.part`))
  renameSync(`${path}.part`, path)
  return path
}

// Yields the CSV rows of a gzip file as string arrays, header row skipped.
export async function* csvRows(path: string): AsyncGenerator<string[]> {
  const lines = createInterface({ input: createReadStream(path).pipe(createGunzip()), crlfDelay: Infinity })
  let first = true
  for await (const line of lines) {
    if (first) {
      first = false
      continue
    }
    if (line.length > 0) yield line.split(',')
  }
}

export function dayStartMs(date: string): number {
  return Date.parse(`${date}T00:00:00Z`)
}

export function clockMs(date: string, hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) throw new Error(`bad time ${hhmm}`)
  return dayStartMs(date) + (h * 60 + m) * 60_000
}

export function toScaledPrice(text: string, scale: number): number {
  const scaled = Number(text) * scale
  const rounded = Math.round(scaled)
  if (Math.abs(scaled - rounded) > 1e-6) throw new Error(`price ${text} is not a multiple of 1/${scale}, fix priceScale`)
  return rounded
}

const RECORDS_PER_FLUSH = 65_536

// Streams records to disk. The header is written last, when the count is known.
export class RecordWriter {
  readonly t0Ms: number
  count = 0
  private readonly path: string
  private readonly kind: Kind
  private readonly priceScale: number
  private readonly fd: number
  private readonly buffer = new ArrayBuffer(RECORDS_PER_FLUSH * RECORD_BYTES)
  private readonly u32 = new Uint32Array(this.buffer)
  private readonly i32 = new Int32Array(this.buffer)
  private readonly f32 = new Float32Array(this.buffer)
  private pending = 0
  private lastTime = 0

  constructor(path: string, kind: Kind, priceScale: number, t0Ms: number) {
    this.path = path
    this.kind = kind
    this.priceScale = priceScale
    this.t0Ms = t0Ms
    mkdirSync(dirname(path), { recursive: true })
    this.fd = openSync(`${path}.part`, 'w')
    writeSync(this.fd, new Uint8Array(HEADER_BYTES))
  }

  // Returns true when the time went backwards and was raised to the last time.
  // Readers can then assume times never go down.
  push(timeMs: number, price: number, amount: number, flags: number): boolean {
    let t = timeMs - this.t0Ms
    if (t < 0) throw new Error(`record at ${timeMs} is before the file start ${this.t0Ms}`)
    const raised = t < this.lastTime
    if (raised) t = this.lastTime
    this.lastTime = t
    const w = this.pending * 4
    this.u32[w] = t
    this.i32[w + 1] = price
    this.f32[w + 2] = amount
    this.u32[w + 3] = flags
    this.pending++
    this.count++
    if (this.pending === RECORDS_PER_FLUSH) this.flush()
    return raised
  }

  close(): void {
    this.flush()
    const header = new DataView(new ArrayBuffer(HEADER_BYTES))
    writeHeader(header, { kind: this.kind, count: this.count, priceScale: this.priceScale, t0Ms: this.t0Ms })
    writeSync(this.fd, new Uint8Array(header.buffer), 0, HEADER_BYTES, 0)
    closeSync(this.fd)
    renameSync(`${this.path}.part`, this.path)
  }

  private flush(): void {
    if (this.pending === 0) return
    writeSync(this.fd, new Uint8Array(this.buffer, 0, this.pending * RECORD_BYTES))
    this.pending = 0
  }
}
