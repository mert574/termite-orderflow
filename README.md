# termite-orderflow

Order flow charts for the browser. Order book heatmap first, then trades,
candles and footprint. Drawn with WebGL2, no runtime dependencies.

Early work. Right now it draws a heatmap and the best bid and ask from a
recorded order book.

## Run it

Needs Node 22.18+ and pnpm.

```sh
pnpm install
pnpm fixtures          # downloads one day from Tardis and converts two 30 minute slices
pnpm fixtures:verify   # checks the slices against Tardis top 25 snapshots
pnpm dev               # demo at localhost:5173
```

Pick a slice with `?slice=1800-1830`. Slices are listed in `fixtures/fixtures.json`.

## Docs

User docs are in `apps/docs` (`pnpm docs:dev`). `termite-orderflow-mcp` gives
the same docs to coding agents. Notes for working on this repo are in
`AGENTS.md` and `docs/`.

## Fixture data

Real data comes from [Tardis](https://tardis.dev). The first day of every month
is free without an API key. `scripts/fixtures.ts` downloads the raw CSV files to
`fixtures/.cache` and writes binary files to `fixtures/data`. Neither folder is
in git. `--full` also writes the whole day. For BTCUSDT that is 79M book updates and 1.2GB.

Every slice starts with a snapshot of the book, so it can be read on its own.
The binary format is in `packages/core/src/format.ts`.

## Checks

```sh
pnpm typecheck
pnpm test
pnpm build
node scripts/screenshot.ts http://localhost:5173/ out.png   # needs Chrome and a running demo
```

## License

MIT
