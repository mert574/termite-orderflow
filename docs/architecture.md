# Architecture

## Data to screen

1. **Records.** A fixture file is read with `readRecords` (`packages/core/src/format.ts`).
   It gives three typed array views over the same bytes, so there is no parsing
   and no copy.
2. **Book.** `OrderBook` (`book.ts`) applies L2 updates. Amount 0 removes a level.
   The first snapshot update after a normal one clears the book.
3. **Grid.** `buildHeatmap` (`heatmap.ts`) replays the book and takes its state at
   the end of every time column. Each level adds its size to the cell for its
   price row. It runs twice. The first pass finds the price range from the best
   bid and ask, the second fills the grid.
4. **GPU.** `createChart` (`chart.ts`) uploads the grid as one `R32F` texture and
   draws a full screen quad. The fragment shader turns size into color. The best
   bid and ask are two `LINE_STRIP`s on top.

## Color

Size is divided by the value at the 99.5% quantile of non-empty cells, clamped
to 1, then raised to `gamma` (0.6). So one huge wall does not make everything
else dark. The ramp is navy, blue, cyan, yellow, white.

## Known limits of the first version

- The whole slice is one texture. GPUs allow 4k to 16k per side. A full day at
  1s columns is 86k columns, so long ranges need tiles. See `roadmap.md`.
- `R32F` can't be filtered linearly in WebGL2 without an extension, so the
  texture uses `NEAREST`.
- No axes, pan or zoom yet. The chart always shows the whole heatmap.
- `buildHeatmap` runs on the main thread. A 30 minute slice takes about 200ms.
