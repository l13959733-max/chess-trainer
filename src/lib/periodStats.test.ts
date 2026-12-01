import { describe, expect, it } from 'vitest'
import { pickPeriod, summarize } from './periodStats'
import type { PGame } from './progressStats'

const g = (i: number, o: Partial<PGame> = {}): PGame => ({
  uuid: 'g' + i, t: 1_000_000 + i * 86400, hour: 12, weekday: 0, color: 'w', result: 'w', how: 'resigned', rating: 600 + i, opp: 600, oppName: 'x',
  family: 'Italian Game', analysed: true, safe: 90, moves: 30, clockMoves: [30, 0, 0, 0, 0], moveBuckets: [10, 10, 10, 0, 0], mistakes: [], sans: [], ...o,
})

describe('a period of games', () => {
  it('picks the last 10, the last 30 days, or all', () => {
    const G = Array.from({ length: 40 }, (_, i) => g(i))
    const now = G[39].t
    expect(pickPeriod(G, 'ten').map((x) => x.uuid)).toEqual(G.slice(-10).map((x) => x.uuid))
    expect(pickPeriod(G, 'month', now)).toHaveLength(31) // day 9 … day 39
    expect(pickPeriod(G, 'all')).toHaveLength(40)
  })
  it('sums results, rating, mistakes by family and phase, the biggest kind and the openings', () => {
    const gs = [
      g(1, { result: 'w', mistakes: [{ move: 8, kind: 'i', phase: 'o', clock: 0 }, { move: 20, kind: 'i', phase: 'm', clock: 1 }] }),
      g(2, { result: 'l', mistakes: [{ move: 30, kind: 'f', phase: 'e', clock: 3 }, { move: 25, kind: 'o', phase: 'm', clock: 2 }] }),
      g(3, { result: 'd', analysed: false, family: 'Scandinavian Defense' }),
      g(4, { result: 'l', family: 'Scandinavian Defense' }),
      g(5, { result: 'l', family: 'Scandinavian Defense', safe: 70 }),
    ]
    const s = summarize(gs)
    expect([s.games, s.won, s.lost, s.drawn]).toEqual([5, 1, 3, 1])
    expect([s.from, s.to]).toEqual([601, 605])
    expect(s.checked).toBe(4)
    expect(s.perGame).toBe(1) // 4 mistakes in 4 checked games
    expect(s.family).toEqual({ opponent: 2, chance: 1, other: 1 })
    expect(s.phase).toEqual({ opening: 1, middlegame: 2, endgame: 1 })
    expect(s.top).toEqual({ category: 'ignored-threat', n: 2 })
    expect(s.most).toEqual({ family: 'Scandinavian Defense', games: 3, points: 0.5 })
    expect(s.worst).toBeNull() // the Italian (2 games) is too few to be called the worst
    expect(s.uuids).toEqual(['g1', 'g2'])
    expect(s.safe).toBe(85)
  })
})
