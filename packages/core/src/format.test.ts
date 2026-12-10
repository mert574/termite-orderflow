import { describe, expect, it } from 'vitest'
import {
  FIELD_AMOUNT,
  FIELD_FLAGS,
  FIELD_PRICE,
  FIELD_TIME,
  FLAG_ASK_OR_BUY,
  HEADER_BYTES,
  KIND_BOOK,
  RECORD_BYTES,
  readRecords,
  writeHeader,
} from './format.ts'

function file(records: [time: number, price: number, amount: number, flags: number][]): ArrayBuffer {
  const buffer = new ArrayBuffer(HEADER_BYTES + records.length * RECORD_BYTES)
  writeHeader(new DataView(buffer), { kind: KIND_BOOK, count: records.length, priceScale: 10, t0Ms: 1_793_491_200_000 })
  const u32 = new Uint32Array(buffer, HEADER_BYTES)
  const i32 = new Int32Array(buffer, HEADER_BYTES)
  const f32 = new Float32Array(buffer, HEADER_BYTES)
  records.forEach(([time, price, amount, flags], i) => {
    u32[i * 4 + FIELD_TIME] = time
    i32[i * 4 + FIELD_PRICE] = price
    f32[i * 4 + FIELD_AMOUNT] = amount
    u32[i * 4 + FIELD_FLAGS] = flags
  })
  return buffer
}

describe('readRecords', () => {
  it('reads back what was written', () => {
    const { header, u32, i32, f32 } = readRecords(file([[40, -775_227, 19.5, FLAG_ASK_OR_BUY]]))
    expect(header).toEqual({ kind: KIND_BOOK, count: 1, priceScale: 10, t0Ms: 1_793_491_200_000 })
    expect([u32[FIELD_TIME], i32[FIELD_PRICE], f32[FIELD_AMOUNT], u32[FIELD_FLAGS]]).toEqual([40, -775_227, 19.5, FLAG_ASK_OR_BUY])
  })

  it('rejects a file whose size does not match the header', () => {
    const buffer = file([[0, 1, 1, 0]])
    expect(() => readRecords(buffer.slice(0, buffer.byteLength - 4))).toThrow('header says')
  })

  it('rejects a file without the magic value', () => {
    expect(() => readRecords(new ArrayBuffer(HEADER_BYTES))).toThrow('not a termite-orderflow fixture')
  })
})
