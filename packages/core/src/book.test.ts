import { describe, expect, it } from 'vitest'
import { OrderBook } from './book.ts'

describe('OrderBook', () => {
  it('removes a level when the amount is 0', () => {
    const book = new OrderBook()
    book.apply(100, 2, false, false)
    book.apply(100, 0, false, false)
    expect(book.bestBid()).toBeUndefined()
  })

  it('replaces the whole book when a new snapshot starts', () => {
    const book = new OrderBook()
    book.apply(100, 1, false, true)
    book.apply(105, 1, true, true)
    book.apply(99, 1, false, false)
    // New snapshot: the old levels must be gone, both sides.
    book.apply(200, 1, false, true)
    book.apply(201, 1, true, true)
    expect(book.top('bids', 10)).toEqual([[200, 1]])
    expect(book.top('asks', 10)).toEqual([[201, 1]])
  })

  it('sorts the top levels best first', () => {
    const book = new OrderBook()
    for (const price of [98, 100, 99]) book.apply(price, 1, false, false)
    for (const price of [103, 101, 102]) book.apply(price, 1, true, false)
    expect(book.top('bids', 2).map(([p]) => p)).toEqual([100, 99])
    expect(book.top('asks', 2).map(([p]) => p)).toEqual([101, 102])
  })
})
