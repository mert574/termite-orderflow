// Binary fixture format shared by the Node scripts and the browser.
//
// A file is a 32 byte header and then fixed 16 byte records:
//   u32 time in ms since header.t0Ms
//   i32 price * header.priceScale
//   f32 amount (0 removes the level in a book file)
//   u32 flags (see FLAG_*)
// All values are little endian. Records are 16 bytes so one ArrayBuffer can be
// read through Uint32Array, Int32Array and Float32Array views at once.

export const MAGIC = 0x31464f54 // "TOF1"
export const VERSION = 1
export const HEADER_BYTES = 32
export const RECORD_BYTES = 16

export const KIND_BOOK = 1
export const KIND_TRADES = 2
export type Kind = typeof KIND_BOOK | typeof KIND_TRADES

// Book: set for asks, clear for bids. Trades: set when the buyer was the taker.
export const FLAG_ASK_OR_BUY = 1
// Book only. The record is part of a full snapshot. The first snapshot record
// after a normal update means the reader must clear the book first.
export const FLAG_SNAPSHOT = 2

export interface Header {
  kind: Kind
  count: number
  priceScale: number
  t0Ms: number
}

export function writeHeader(view: DataView, header: Header): void {
  view.setUint32(0, MAGIC, true)
  view.setUint16(4, VERSION, true)
  view.setUint16(6, header.kind, true)
  view.setUint32(8, header.count, true)
  view.setUint32(12, header.priceScale, true)
  view.setFloat64(16, header.t0Ms, true)
  view.setUint32(24, 0, true)
  view.setUint32(28, 0, true)
}

export function readHeader(view: DataView): Header {
  if (view.byteLength < HEADER_BYTES) throw new Error('fixture file is shorter than its header')
  if (view.getUint32(0, true) !== MAGIC) throw new Error('not a termite-orderflow fixture file')
  const version = view.getUint16(4, true)
  if (version !== VERSION) throw new Error(`fixture version ${version} is not supported, expected ${VERSION}`)
  const kind = view.getUint16(6, true)
  if (kind !== KIND_BOOK && kind !== KIND_TRADES) throw new Error(`unknown fixture kind ${kind}`)
  return {
    kind,
    count: view.getUint32(8, true),
    priceScale: view.getUint32(12, true),
    t0Ms: view.getFloat64(16, true),
  }
}

// Word offsets inside a record. Record i starts at word i * 4.
export const FIELD_TIME = 0
export const FIELD_PRICE = 1
export const FIELD_AMOUNT = 2
export const FIELD_FLAGS = 3

// The record area seen through three views of the same bytes. Read time and
// flags from u32, price from i32 and amount from f32.
export interface Records {
  header: Header
  u32: Uint32Array
  i32: Int32Array
  f32: Float32Array
}

export function readRecords(buffer: ArrayBuffer): Records {
  const header = readHeader(new DataView(buffer))
  const expected = HEADER_BYTES + header.count * RECORD_BYTES
  if (buffer.byteLength !== expected) {
    throw new Error(`fixture has ${buffer.byteLength} bytes, header says ${expected}`)
  }
  const words = header.count * 4
  return {
    header,
    u32: new Uint32Array(buffer, HEADER_BYTES, words),
    i32: new Int32Array(buffer, HEADER_BYTES, words),
    f32: new Float32Array(buffer, HEADER_BYTES, words),
  }
}
