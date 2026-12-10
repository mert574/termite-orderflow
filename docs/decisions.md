# Decisions

Newest at the bottom. When one changes, edit it in place and say why.

## Own chart engine, no lightweight-charts

The product is a Bookmap or TradingLite style view. Heatmap, best bid and ask,
trade bubbles, later candles and footprint. lightweight-charts counts time in
bar indexes, but a heatmap needs continuous time. Its plugins draw with
Canvas2D on the main thread, and it shows a TradingView logo unless you add
attribution elsewhere. What it would give us (two axes, crosshair, pan and
zoom) is small next to that.

We also don't copy its plugin API for compatibility. Its plugins expect series,
bar indexes and Canvas2D targets. We may borrow names people know
(`createChart`, `timeToCoordinate`) where they fit.

## TypeScript and WebGL2, no WASM, no WebGPU for now

The heavy work is on the GPU. The CPU only applies book updates and fills
columns, and typed arrays are fast enough for that. WASM would add bundler pain
and a copy at the JS boundary. WebGPU is not yet safe on every browser we
target. Revisit WASM only for a kernel that profiling shows is slow, for
example footprint aggregation over millions of trades.

Browser target is evergreen from the last two years. WebGL2, OffscreenCanvas,
ES2022, Safari 16.4+.

## Real data from Tardis first, synthetic data later

One free Tardis day has 79M book updates. That is enough to stress the
renderer and it looks like a real market, which a generator only gets close to.
A seeded generator comes later, for multi-week ranges and extreme sizes, tuned
against Tardis days.

## Scope matches TradingLite's chart, without scripting

Heatmap, bubbles, candles, footprint, volume profile, TPO, indicator panes and
drawing tools are library work. Layouts, alerts, accounts and a scripting
language are app work and belong in termite (the app). No scripting language
for now. A JS indicator API covers most of it.

## MIT license

The free, open renderer is the whole point next to paid ones, so the license
should not get in the way.

## User docs ship as an MCP server

`apps/docs` is the VitePress site. `packages/mcp` bundles the same markdown so
coding agents of library users can search and read it. One source, two outputs.
