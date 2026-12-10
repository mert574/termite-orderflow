// Order book built from L2 updates. Prices are scaled integers as in format.ts.
export class OrderBook {
  readonly bids = new Map<number, number>()
  readonly asks = new Map<number, number>()
  private inSnapshot = false

  // True while the last update was part of a snapshot.
  get snapshotting(): boolean {
    return this.inSnapshot
  }

  // An update with amount 0 removes the level. The first snapshot update after
  // a normal one starts a new full book, so both sides are cleared first.
  apply(price: number, amount: number, isAsk: boolean, isSnapshot: boolean): void {
    if (isSnapshot && !this.inSnapshot) {
      this.bids.clear()
      this.asks.clear()
    }
    this.inSnapshot = isSnapshot
    const side = isAsk ? this.asks : this.bids
    if (amount === 0) side.delete(price)
    else side.set(price, amount)
  }

  bestBid(): number | undefined {
    let best: number | undefined
    for (const price of this.bids.keys()) if (best === undefined || price > best) best = price
    return best
  }

  bestAsk(): number | undefined {
    let best: number | undefined
    for (const price of this.asks.keys()) if (best === undefined || price < best) best = price
    return best
  }

  // Best levels first: highest bids, lowest asks.
  top(side: 'bids' | 'asks', depth: number): [price: number, amount: number][] {
    const levels = [...this[side].entries()]
    levels.sort(side === 'bids' ? (a, b) => b[0] - a[0] : (a, b) => a[0] - b[0])
    return levels.slice(0, depth)
  }
}
