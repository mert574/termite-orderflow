# Your own data

The library does not come with market data. You record it from your exchange
and pass it in.

Today the input is the termite-orderflow binary format. An API that takes
updates straight from a WebSocket is planned.

## Binary format

A 32 byte header and then 16 byte records. All values are little endian.

Header:

| Offset | Type | Field |
|---|---|---|
| 0 | u32 | magic, `0x31464F54` (`TOF1`) |
| 4 | u16 | version, 1 |
| 6 | u16 | kind. 1 for book updates, 2 for trades |
| 8 | u32 | number of records |
| 12 | u32 | price scale. Prices are stored as `price * scale` |
| 16 | f64 | start time in epoch ms |
| 24 | 8 bytes | reserved, write 0 |

Record:

| Offset | Type | Field |
|---|---|---|
| 0 | u32 | ms since the start time |
| 4 | i32 | price times price scale |
| 8 | f32 | amount. In a book file, 0 removes the level |
| 12 | u32 | flags |

Flags:

- Bit 0 (`FLAG_ASK_OR_BUY`). Book file, the update is on the ask side. Trades
  file, the buyer was the taker.
- Bit 1 (`FLAG_SNAPSHOT`). Book file only. The update is part of a full
  snapshot. The first snapshot record after a normal one clears the book.

Times must never go down. A book file should start with a snapshot.

## Writing a file

`writeHeader` writes the header. The record layout is plain typed arrays.

```ts
import { FLAG_ASK_OR_BUY, HEADER_BYTES, KIND_BOOK, RECORD_BYTES, writeHeader } from 'termite-orderflow'

const buffer = new ArrayBuffer(HEADER_BYTES + updates.length * RECORD_BYTES)
writeHeader(new DataView(buffer), { kind: KIND_BOOK, count: updates.length, priceScale: 10, t0Ms })

const u32 = new Uint32Array(buffer, HEADER_BYTES)
const i32 = new Int32Array(buffer, HEADER_BYTES)
const f32 = new Float32Array(buffer, HEADER_BYTES)
updates.forEach((u, i) => {
  u32[i * 4] = u.timeMs - t0Ms
  i32[i * 4 + 1] = Math.round(u.price * 10)
  f32[i * 4 + 2] = u.amount
  u32[i * 4 + 3] = u.side === 'ask' ? FLAG_ASK_OR_BUY : 0
})
```
