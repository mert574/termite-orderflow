# termite-orderflow

Order flow charts for the browser. Order book heatmap first, then trades,
candles and footprint. WebGL2, TypeScript, no runtime dependencies in the
library.

## Layout

| Path | What |
|---|---|
| `packages/core` | The library, published as `termite-orderflow` |
| `packages/mcp` | MCP server that gives coding agents our user docs, published as `termite-orderflow-mcp` |
| `apps/demo` | Dev playground that draws the fixtures |
| `apps/docs` | User docs site (VitePress). The MCP server ships these same pages |
| `docs/` | Knowledge for people and agents working on this repo. Design, decisions, data notes |
| `scripts/` | Fixture download, convert, verify and the screenshot tool |
| `fixtures/fixtures.json` | Which Tardis days and slices to build |

`apps/docs` is for library users. `docs/` is for us. Don't mix them.

## Commands

```sh
pnpm install
pnpm fixtures            # download Tardis data and write fixtures/data (gitignored)
pnpm fixtures:verify     # compare slices with Tardis top 25 snapshots
pnpm dev                 # demo
pnpm docs:dev            # docs site
pnpm mcp                 # build and run the MCP server on stdio
pnpm typecheck
pnpm test
pnpm build
node scripts/screenshot.ts http://localhost:5173/ out.png   # demo must be running
```

Run typecheck, test and build before calling a change done. For anything that
draws, take a screenshot and look at it. A passing build says nothing about
what is on the canvas.

## Rules

- No runtime dependencies in `packages/core`. Ask before adding one.
- No lightweight-charts and no compatibility layer for it. See `docs/decisions.md`.
- Source files use `.ts` import extensions and erasable TypeScript only (no
  enums, no parameter properties), so Node runs the scripts without a build.
- Prices are scaled integers everywhere (`price * priceScale`). Never compare
  float prices.
- Times in fixture files are ms offsets from the header `t0Ms`.
- Tests and done-requirements never depend on timing, a GPU, Docker, a specific
  machine or more than one browser. Check work counters, recorded GL calls and
  pixel probes in software WebGL instead. See "How we check" in
  `docs/roadmap.md`.
- When a decision changes, update `docs/decisions.md` in the same change.
- User docs in `apps/docs` change together with the public API in
  `packages/core/src/index.ts`.

## Writing style

Docs, comments and commit messages use plain short sentences. No em-dashes.
No marketing words. Say what the code does.

## Where to read more

- `docs/architecture.md` how data flows from a file to the screen
- `docs/data.md` the fixture pipeline, the binary format and Tardis quirks
- `docs/decisions.md` what we chose and why
- `docs/roadmap.md` what comes next
