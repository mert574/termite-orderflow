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

## How to work

- Understand the problem before you build. Read the code, the docs and earlier
  decisions first. If you can't say what the problem is in one sentence, you
  aren't ready to write code for it.
- Keep a change small enough to review in one sitting. Delete before you add.
  If it grows big, stop and propose a split.
- Fix the cause. No workaround on top of a workaround. If the real fix is out
  of scope, say so and suggest a follow-up.
- Quality is not negotiable. Never hack around a failing test or a type error.
  Fix the reason. Avoid ugly ternaries and nested nullable chains.
- When a mistake shows up a second time, fix the system with a lint rule, a
  type, a test or a hook. A note only helps if someone reads it at the right
  moment.
- Push back when something looks wrong, incomplete or unclear. Tell questions
  apart from instructions, and ask when unsure.
- When the same point gets pushed back on twice, stop making fixes and ask what
  was missed.
- Capture enough test output on the first run, about 100 lines or more. Don't
  grep it down to one line and then run the suite again.

## Show the work

Put these checks in the reply, before the answer, so skipping one is visible.

- **Architecture or storage advice.** Give at least two options with concrete
  trade-offs, each citing code in this repo by `path:line`. If only one works,
  say why the others don't, with citations.
- **"Check", "verify", "does this match".** Quote the source pattern with
  `path:line`, put the new code next to it and name each difference. If the
  text doesn't match exactly, the answer is "doesn't match".
- **Claims about how something works.** Trace the code path and cite it before
  saying it runs in a worker, is cached or is the slow part. For profiling,
  confirm the hook is on the real function in the live path. A hook that
  records zero calls is on the wrong function.
- **What you checked.** Say which parts you verified and which you didn't.
- **Outcomes.** Report what changed for the user or the system. Lines, files or
  agent counts are not progress.

## Writing style

Docs, code comments and commit messages all follow this.

- Plain English, as an engineer who learned it as a second language would
  write. Simple words, short sentences, no idioms. Drop any word picked to
  sound clever.
- No em-dashes. No Oxford comma (no comma before "and" or "or").
- No "claim: elaboration" colon and no semicolon doing the same job. Use two
  sentences, or fold the detail in with "that" or "where".
- No "X, not Y" and no "not just X but Y". State the positive fact and stop.
- No trailing tags like "..., the demo included". Start a new sentence.
- Vary sentence length. Mix short ones in. Fragments are fine.
- Describe what the code does, not an abstract model of it. "We add the key to
  `failedKeys`" beats "the key is marked as failed".
- No private jargon, no restating what the reader already has, and numbers only
  when the claim needs them. Name a value once, then refer to it.
- Cut the first draft. It is usually about twice as long as it needs to be.
- No marketing words. No competitor names or prices in public files.

## Where to read more

- `docs/architecture.md` how data flows from a file to the screen
- `docs/data.md` the fixture pipeline, the binary format and Tardis quirks
- `docs/decisions.md` what we chose and why
- `docs/roadmap.md` what comes next
