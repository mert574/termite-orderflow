# Roadmap

Every milestone ends with an npm release someone can use. A milestone is done
when every line in its "done when" list is true and checked by an automated
test. Opinions don't count.

Versions stay at 0.x and the API can break until milestone 6. Then 1.0.

## How we check

Done-requirements must pass the same way on any machine. Development machines
change, and a cloud environment may have no GPU and no Docker. So no check
depends on timing, on hardware or on a specific browser build beyond what the
lockfile pins.

- **Work counters.** The renderer counts its own work. Bytes uploaded to the
  GPU, draw calls, cells processed and bytes kept in memory. Tests drive a
  scripted session (load, pan, zoom, live replay) and assert on the counts.
  Example: adding one live column uploads one column and nothing more. Example:
  frame work with four weeks loaded equals frame work with one hour loaded,
  because only visible tiles are touched. Counts are exact, so they never
  flake.
- **Recorded GL calls.** Unit tests run against a fake WebGL context that
  records calls and buffer contents. No browser needed. This checks what we
  send to the GPU (texture data, vertex positions, uniforms).
- **Pixel probes.** A few tests render in Playwright's bundled Chromium with
  software WebGL and read back single pixels with `readPixels`. They assert
  meaning, not whole images. Example: the cell at a known wall is brighter than
  the empty cell next to it. Example: the bid line crosses column 100 at row
  212. No GPU needed.
- **Bundle size.** Core stays under 60KB gzip through 1.0, without optional
  parts (footprint text, drawing tools) that load on demand.

Not done-requirements, only tools for us:

- Timing benchmarks. The benchmark page reports CPU time per operation on
  whatever machine runs it. Good for finding slow code, useless as a pass or
  fail line across machines.
- Full screenshot diffs. Handy for looking at changes, but pixels differ
  between software and hardware WebGL.
- Other browsers. We target Chrome and Edge, Firefox and Safari 16.4+, and
  test them by hand before a release.

## 0. Foundations

- ESLint in CI.
- Work counters in the renderer and the fake WebGL context for tests.
- Pixel probe setup in Playwright with software WebGL.
- Bundle size check.
- Three fixture days. A calm day, a crash day and a squeeze day.
- Seeded synthetic generator for what Tardis can't give. Four weeks of data,
  10x update rates, books 20k levels deep. Its output is tuned until simple
  stats (spread, depth shape, wall lifetimes) match the Tardis days within
  20%.

Done when: CI runs lint, unit tests, counter tests, pixel probes and the bundle
check on every push, and the generator stats test passes.

## 1. Heatmap (0.1)

The first release worth telling people about.

- **Viewport.** Continuous time on x, price on y. Pan with drag, zoom with wheel
  and pinch, kinetic scrolling on touch. Price autoscale with manual override.
- **Axes and crosshair.** Readable tick steps for time and price, local time
  zones, number formats per locale. Crosshair shows price, time and size.
- **Tiles and levels.** The grid splits into fixed width tiles with coarser
  copies for zoomed out views. Only visible tiles live on the GPU. Old tiles
  leave GPU memory and come back from the worker when you scroll back.
- **Worker.** Book replay and grid building run in a worker. Data reaches the
  main thread as transferable arrays.
- **Streaming.** Snapshot plus deltas in, columns out. The newest tile is a
  ring buffer texture. Loaded history and the live stream join with no gap and
  no double column.
- **Depth profile.** The current book as a bar chart on the right edge, updated
  with every update.
- **Long sessions.** A memory cap. The oldest data is merged into coarser levels
  and then dropped, so a tab can stay open for a week.
- **Robustness.** Survives WebGL context loss (sleep, GPU reset, too many tabs)
  and rebuilds the GPU state. Works on HiDPI screens and when moved between
  screens with different pixel ratios.
- **Color.** Contrast and gamma at runtime, several color ramps, a legend.
- **Hosted demo.** The docs site on GitHub Pages with a replay of synthetic
  data, so it needs no data source and no license.

Done when:
- A scripted pan and zoom over four weeks of synthetic data does the same frame
  work (cells, uploads, draw calls) as over one hour.
- Each live column uploads exactly one column of texels.
- Grid building runs in the worker. The main thread counter for book updates
  applied stays at 0 during a full day load.
- A simulated week of live updates (replayed fast in a test). Kept bytes stop
  growing once the memory cap is reached and stay under it.
- History and live join tests. No missing and no duplicate column at the seam,
  checked on generated data with a gap.
- A forced context loss (`WEBGL_lose_context`) during a replay. After restore
  the pixel probes give the same answers as before.
- Pixel probes for a known wall, the empty area at the spread and the bid and
  ask lines on a fixture slice.
- Docs and the MCP server cover every public export.

## Check demand

Before milestone 2, launch 0.1 properly. A Show HN post, r/algotrading and
crypto dev Discords, each pointing at the hosted demo.

Look at it 4 weeks later. Signals that count are issues from people we don't
know, npm downloads that don't come from CI, and anyone building something
with it. If there are none, change the plan before writing more features. Stars
alone don't count.

## 2. Trades and many sources (0.2)

- Trade bubbles, area by volume, color by side, instanced circles.
- Zoomed out, trades merge per cell. Filter by minimum size.
- Liquidations as their own markers.
- **Aggregated book.** The user passes several books (for example one per
  venue) and the chart merges them into one heatmap. Each source declares its
  tick size and size multiplier, so everything maps to one price grid and one
  unit first. Per source toggles.
- Trade tooltip with price, size, side, time and source.

Done when:
- With 1M generated trades loaded, the number of bubbles drawn per frame
  depends only on the visible range. Zoomed out it is capped by merging.
- Merged bubbles keep total volume per cell, exactly, in a unit test.
- The aggregated grid equals the sum of the single source grids, exactly.
- Sources with different tick sizes and size multipliers map to the right rows
  and units, in unit tests.

## 3. Candles, panes and many charts (0.3)

- Candles from trades on the continuous time axis, or from the user's OHLCV.
  Candles, hollow candles, bars, line, area, Heikin Ashi.
- Price scales. Linear, log, percent.
- Panes that share the time axis, with drag to resize.
- 20 built in indicators, computed in the worker and updated per tick without
  recomputing history. Volume, delta, CVD, OI, funding, VWAP, SMA, EMA, Bollinger
  Bands, RSI, MACD, ATR, Stochastic and others.
- **Many charts on one page.** Browsers allow about 16 WebGL contexts per page.
  A grid of 12 charts plus panes goes past that. All charts share one context
  and draw to their own canvases. Crosshair and time range sync between charts.

Done when:
- Frame work with 1M candles loaded equals frame work with 10k, for the same
  visible range.
- A live tick updates each indicator in constant work. The counter of history
  bars touched per tick stays at 0.
- Indicator values match a reference implementation (for example TA-Lib) to
  1e-9 on generated data.
- 16 charts on one page create exactly one WebGL context. Pixel probes on two
  charts show synced crosshairs.

## 4. Footprint and profiles (0.4)

- Text on the GPU with a signed distance field glyph atlas. Sharp at any zoom
  and pixel ratio.
- Footprint. Bid and ask volume per price per candle, delta, stacked
  imbalances, at least 10 styles.
- Volume profile for the visible range, per session and for a fixed range.
  Delta profile.
- TPO (market profile). It needs the same text and per-row layout.

Done when:
- All text draws in one draw call per pane, whatever the number of labels.
- Glyph atlas uploads only when a new character or size shows up, not per
  frame.
- Footprint and profile numbers match totals computed straight from the trades,
  exactly.
- Footprint and TPO code loads only when used and is not in the core bundle.

## 5. Liquidity analytics (0.5)

A renderer only draws data. These features answer questions about it.

- **Wall tracking.** Find large resting levels and follow each one over its
  life. When it appeared, how big it got, and how it ended (pulled, eaten by
  trades or left behind). Shown on the chart and available as events.
- **Spoof hint.** Walls pulled when price gets close, as a score per wall.
- **Absorption.** Large volume traded into a level that holds.
- **Liquidity delta.** Size added and removed per side over time, as a pane.
- **Iceberg hint.** Trades at a level that are bigger than its visible size.

Done when: on generated data, wall tracking finds at least 90% of the walls the
generator placed over a size threshold and has under 10% wrong endings. The
generator knows every wall it placed and how it ended, so the labels come for
free and nothing from Tardis goes in the repo.

## 6. Tools and API (1.0)

- Drawing tools. Horizontal and trend lines, rays, rectangles, ranges, fib,
  text. Snap to price and to candles. Save and load as JSON.
- Primitive API with WebGL access so users add their own layers.
- Indicator API in JS, running in the worker like the built in ones.
- React, Vue and Svelte wrappers as small separate packages.
- API reference generated from the types. A semver policy and a deprecation
  rule (one minor version of warnings before removal).
- API review, then freeze for 1.0.

Done when: three built in features are rebuilt on the public APIs (one
indicator, one drawing tool, one analytics layer) with no private access, and
their existing tests still pass. That proves the APIs are enough.

## Later

- Draw in a worker with OffscreenCanvas, so a busy main thread can't drop
  frames.
- WebGPU renderer behind the same interface.
- Order level (L3) data where exchanges offer it, for real queue and iceberg
  views.
- Options data. Gamma exposure levels and heatmap.
- DOM ladder and time and sales panels.
- termite (the app) uses this library as its chart.

## Not planned

- A scripting language. The JS indicator API covers it.
- Market data or exchange adapters. You bring your own data and pass it in
  through the API. See `decisions.md`.
- Compatibility with lightweight-charts plugins. See `decisions.md`.
