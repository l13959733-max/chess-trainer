import { describe, expect, it } from 'vitest'
import { HABITS, castledEarly, gameHabits, habitResult } from './habits'
import type { PGame } from './progressStats'

const game = (o: Partial<PGame> = {}): PGame => ({
  uuid: 'g', t: 1, hour: 12, weekday: 0, color: 'w', result: 'w', how: 'resigned', rating: 600, opp: 600, oppName: 'x', family: 'Italian Game',
  analysed: true, safe: 100, moves: 30, clockMoves: [10, 10, 10, 0, 0], moveBuckets: [10, 10, 10, 0, 0], mistakes: [],
  sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6', 'd3', 'd6', 'c3', 'O-O', 'h3', 'h6', 'Re1', 'a6', 'a4', 'Ba7', 'Nbd2', 'Re8', 'Nf1', 'Be6', 'Bxe6', 'Rxe6'],
  ...o,
})
const H = (id: string) => HABITS.find((h) => h.id === id)!

describe('habits', () => {
  it('castling: by your own 10th move, for White and Black', () => {
    expect(castledEarly(game())).toBe(true)
    expect(castledEarly(game({ color: 'b' }))).toBe(true) // ...O-O on Black's 6th move
    const late = game({ sans: game().sans.map((s) => (s === 'O-O' ? 'Kf1' : s)) })
    expect(castledEarly(late)).toBe(false)
    expect(castledEarly(game({ sans: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7'] }))).toBeNull() // too short to say
  })
  it('a mistake habit only counts games Hoppy checked', () => {
    const threat = H('threat')
    expect(threat.kept(game({ analysed: false }))).toBeNull()
    expect(threat.kept(game({ mistakes: [{ move: 12, kind: 'i', phase: 'm', clock: 1 }] }))).toBe(false)
    expect(threat.kept(game({ mistakes: [{ move: 12, kind: 'f', phase: 'm', clock: 1 }] }))).toBe(true) // another habit
  })
  it('time: under a tenth of the clock breaks it, short games say nothing', () => {
    expect(H('clock').kept(game({ clockMoves: [10, 10, 5, 3, 2] }))).toBe(false)
    expect(H('clock').kept(game({ moves: 8 }))).toBeNull()
  })
  it('counts the last 20 games, the 20 before, the streak and the trend', () => {
    const gs = Array.from({ length: 40 }, (_, i) => game({ t: i, analysed: true, mistakes: i < 20 ? (i % 2 ? [{ move: 5, kind: 'h', phase: 'o', clock: 0 }] : []) : i >= 37 ? [] : i % 4 ? [] : [{ move: 5, kind: 'h', phase: 'o', clock: 0 }] }))
    const r = habitResult(H('guard'), gs)!
    expect(r.of).toBe(20)
    expect(r.before).toEqual({ kept: 10, of: 20 })
    expect(r.kept).toBe(15)
    expect(r.trend).toBe('up')
    expect(r.good).toBe(true)
    expect(r.streak).toBe(3) // games 37–39; game 36 had a mistake
    expect(r.last).toHaveLength(10)
  })
  it('too few games: no verdict', () => {
    expect(habitResult(H('guard'), [game(), game()])).toBeNull()
  })
})

describe('the habits of one game', () => {
  it('lists every habit the game can say something about, broken ones as broken', () => {
    const g = game({ mistakes: [{ move: 14, kind: 'i', phase: 'm', clock: 2 }], clockMoves: [10, 10, 5, 3, 2] })
    const r = Object.fromEntries(gameHabits(g).map((x) => [x.def.id, x.kept]))
    expect(r).toEqual({ threat: false, guard: true, free: true, checks: true, castle: true, clock: false })
  })
  it('a game Hoppy has not checked only says what the moves and the clock say', () => {
    expect(gameHabits(game({ analysed: false })).map((x) => x.def.id)).toEqual(['castle', 'clock'])
  })
})
