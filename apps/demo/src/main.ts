import { buildHeatmap, createChart, readRecords } from 'termite-orderflow'

// Pick another slice with ?fixture=...&slice=...
const params = new URLSearchParams(location.search)
const fixture = params.get('fixture') ?? 'btcusdt-2026-11-01'
const slice = params.get('slice') ?? '0000-0030'

const status = document.getElementById('status')!
const container = document.getElementById('chart')!

async function main(): Promise<void> {
  const res = await fetch(`/${fixture}/${slice}/book.bin`)
  if (!res.ok) throw new Error(`no fixture at ${res.url}, run pnpm fixtures first`)
  const records = readRecords(await res.arrayBuffer())

  const started = performance.now()
  // One column per second, one row per 1 USD (10 ticks at a 0.1 tick).
  const heatmap = buildHeatmap(records, { columnMs: 1000, rowTicks: 10 })
  const buildMs = performance.now() - started

  const chart = createChart(container)
  chart.setHeatmap(heatmap)

  const from = new Date(heatmap.t0Ms).toISOString().slice(0, 16).replace('T', ' ')
  const low = heatmap.priceMin / heatmap.priceScale
  const high = (heatmap.priceMin + heatmap.rows * heatmap.rowTicks) / heatmap.priceScale
  status.textContent =
    `${fixture} ${from} UTC, ${heatmap.cols} x ${heatmap.rows} cells, ` +
    `${low}-${high}, ${records.header.count.toLocaleString()} updates, built in ${buildMs.toFixed(0)}ms`
  document.body.dataset.ready = 'true'
}

main().catch((error: unknown) => {
  status.textContent = String(error)
  document.body.dataset.ready = 'error'
})
