# Roadmap

Each step should be usable and publishable on its own.

1. **Heatmap.** Axes, crosshair with price, time and size. Pan and zoom on
   continuous time. Tiles and coarser zoom levels so a full day fits. Live
   streaming with a ring buffer texture. Data work in a worker.
2. **Trades.** Bubbles sized by volume. The data is already in `trades.bin`.
3. **Candles and indicator panes.** Volume, CVD, OI.
4. **Footprint and volume profile.** Needs a text renderer for numbers in
   thousands of cells.
5. **Drawing tools, TPO, plugin and indicator API.**

Repo work that is not done yet:

- ESLint.
- CI has not run once. Check the Tardis cache step.
- A second fixture day with a big move.
- Seeded synthetic generator for long ranges and stress tests.
- Playwright screenshot tests in CI.
