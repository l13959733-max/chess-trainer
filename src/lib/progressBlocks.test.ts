import { describe, expect, it } from 'vitest'
import { blocks, ratingLine, trend, weakestNow } from './progressBlocks'
import type { Mistake, PGame } from './progressStats'

const m = (kind: Mistake['kind']): Mistake => ({ move: 10, kind, phase: 'm', clock: 1 })
const g = (i: number, o: Partial<PGame> = {}): PGame => ({
  uuid: 'g' + i, t: i, hour: 12, weekday: 0, color: 'w', result: 'w', how: 'resigned', rating: 600 + i, opp: 600, oppName: 'x',
  family: 'Italian Game', analysed: true, safe: 90, moves: 30, clockMoves: [30, 0, 0, 0, 0], moveBuckets: [10, 10, 10, 0, 0], mistakes: [], sans: [], ...o,
})

describe('progress in blocks of 20 games', () => {
  // the 20 before: 3 mistakes a game, threat not seen in 15 games, 50 % won; the last 20: 2 a game, threat in 8, 70 % won
  const G = [
    ...Array.from({ length: 20 }, (_, i) => g(i, { result: i % 2 ? 'w' : 'l', safe: 85, mistakes: i < 15 ? [m('i'), m('f'), m('o')] : [m('f'), m('o'), m('h')] })),
    ...Array.from({ length: 20 }, (_, i) => g(20 + i, { result: i < 14 ? 'w' : 'l', safe: 90, mistakes: i < 8 ? [m('i'), m('o')] : [m('f'), m('h')] })),
  ]
  const b = blocks(G)
  it('compares the last 20 with the 20 before', () => {
    expect(b.now.games[0].uuid).toBe('g20')
    expect([b.before!.perGame, b.now.perGame]).toEqual([3, 2])
    expect([b.before!.won, b.now.won]).toEqual([50, 70])
    expect([b.before!.safe, b.now.safe]).toEqual([85, 90])
  })
  it('the biggest weakness now counts games, and compares with before', () => {
    // now: free piece 12 games, hanging 12, threat 8 → free piece or hanging (12); before: free piece in 20
    const w = weakestNow(b)!
    expect(w.now).toBe(12)
    expect(['free-piece', 'hung-piece']).toContain(w.category)
    expect(w.of).toBe(20)
    expect(w.before).toBe(w.category === 'free-piece' ? 20 : 5)
    expect(w.trend).toBe(w.category === 'free-piece' ? 'better' : 'worse')
  })
  it('arrows only point when the change is bigger than the noise', () => {
    expect(trend(2, 3, true, 0.3)).toBe('better')
    expect(trend(88, 86, false, 1)).toBe('better')
    expect(trend(3.1, 3, true, 0.3)).toBe('same')
    expect(trend(null, 3, true, 0.3)).toBeNull()
  })
  it('few checked games: no mistake numbers', () => {
    const few = blocks(Array.from({ length: 20 }, (_, i) => g(i, { analysed: i < 5 })))
    expect(few.now.perGame).toBeNull()
    expect(few.before).toBeNull()
    expect(weakestNow(few)).toBeNull()
  })
  it('the rating line keeps the first and the last game', () => {
    const line = ratingLine(Array.from({ length: 1400 }, (_, i) => g(i)), 60)
    expect(line).toHaveLength(60)
    expect([line[0].r, line[59].r]).toEqual([600, 1999])
  })
})
