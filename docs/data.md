# Fixture data

## Source

[Tardis](https://tardis.dev) serves the first day of every month for free,
without an API key. URL shape:

```
https://datasets.tardis.dev/v1/<exchange>/<dataType>/<YYYY>/<MM>/<DD>/<SYMBOL>.csv.gz
```

We use `incremental_book_L2` and `trades` for fixtures and `book_snapshot_25`
only to verify. The license allows internal use only, so Tardis files and our
converted files never go in the repo. See `decisions.md`.

Two gitignored folders hold everything:

- `fixtures/tardis/<exchange>/<type>/<date>/<symbol>.csv.gz` raw downloads
- `fixtures/data/<fixture>/<slice>/` converted `book.bin`, `trades.bin` and
  `meta.json`

The scripts use whatever is already in them and only download what is
missing. For a dev environment without internet, copy both folders in.
`fixtures/data` alone is enough for the demo and tests. `pnpm fixtures:verify`
also needs the raw `book_snapshot_25` file.

Sizes for Binance futures BTCUSDT on 2026-11-01:

| File | gzip | rows |
|---|---|---|
| `incremental_book_L2` | 451 MB | 79M |
| `book_snapshot_25` | 54 MB | |
| `trades` | 9.5 MB | 1.19M |

## Tardis quirks

- A HEAD request returns 404. To get a file size, do a GET with a range
  (`curl -sL -r 0-0 -D - -o /dev/null <url>`) and read `Content-Range`.
- `incremental_book_L2` starts with a full snapshot a few ms before midnight.
- A new `is_snapshot=true` block after normal rows means the connection
  restarted. Clear the book and rebuild it. If you miss this you get ghost walls.
- `book_snapshot_25` columns go level by level, asks and bids side by side:
  `asks[0].price, asks[0].amount, bids[0].price, bids[0].amount, asks[1].price, ...`
- Use the exchange `timestamp`. Ignore `local_timestamp`. Exchange times in the
  BTCUSDT day never went backwards, but the writer still guards against it and
  counts it in `meta.json` as `timesRaised`.

## Pipeline

`scripts/fixtures.ts` streams each CSV through gunzip, so no CSV ever lands on
disk unpacked. It writes every slice in `fixtures/fixtures.json` in one pass.
`--full` also writes the whole day. Each slice starts with a snapshot of the
book at the slice start, so it can be read without the rest of the day.

`scripts/verify-fixture.ts` replays a slice and compares the top 25 levels
with `book_snapshot_25` at about 200 sampled moments. It only checks the top 25
levels, so deeper levels are not verified.

## Binary format

A 32 byte header, then 16 byte records. Little endian. Defined in
`packages/core/src/format.ts`.

| Header offset | Type | Field |
|---|---|---|
| 0 | u32 | magic `TOF1` |
| 4 | u16 | version, now 1 |
| 6 | u16 | kind, 1 book or 2 trades |
| 8 | u32 | record count |
| 12 | u32 | price scale |
| 16 | f64 | `t0Ms`, epoch ms of the file start |
| 24 | 8 bytes | reserved |

| Record offset | Type | Field |
|---|---|---|
| 0 | u32 | ms since `t0Ms` |
| 4 | i32 | price times price scale |
| 8 | f32 | amount. 0 removes the level in a book file |
| 12 | u32 | flags. Bit 0 is ask (book) or buyer taker (trades). Bit 1 is snapshot |

A u32 of ms holds about 49 days, so a file can't be longer than that. Bump the
version when the layout changes. `readHeader` refuses other versions.
