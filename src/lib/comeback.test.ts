import { describe, expect, it } from 'vitest'
import { afterTask, comebackPositions, comingBack, isComeback, isDone, newRound, MAX_COMEBACKS, RETRY_GAP } from './comeback'
import type { Puzzle } from './db'

const pz = (id: string, gameUuid: string, ply: number, extra: Partial<Puzzle> = {}) => ({ id, gameUuid, ply, player: 'l0o2', endTime: 0, ...extra }) as Puzzle

describe('comeback workout', () => {
  it('takes only the mistakes from these games, newest game first, in game order, no bot games', () => {
    const list = [pz('old-9', 'old', 9), pz('new-20', 'new', 20), pz('new-4', 'new', 4), pz('other', 'x', 1), pz('bot', 'new', 2, { source: 'bot' }), pz('jo', 'new', 3, { player: 'johanzii' })]
    expect(comebackPositions(list, ['new', 'old'], 'l0o2').map((p) => p.id)).toEqual(['new-4', 'new-20', 'old-9'])
  })

  it('positions done clean in an earlier round go to the back', () => {
    const list = [pz('a', 'g1', 1), pz('b', 'g1', 2), pz('c', 'g2', 1)]
    expect(comebackPositions(list, ['g1', 'g2'], 'l0o2', new Set(['a'])).map((p) => p.id)).toEqual(['b', 'c', 'a'])
  })

  it('round size is capped', () => {
    const r = newRound('l0o2', ['a', 'b', 'c', 'd'], 3)
    expect(r.queue).toEqual(['a', 'b', 'c'])
    expect(r.size).toBe(3)
  })

  it('clean solve: counted, nothing comes back', () => {
    let r = newRound('l0o2', ['a', 'b'])
    r = afterTask(r, 0)
    expect(r.clean).toEqual(['a'])
    expect(r.firstTry).toBe(1)
    expect(r.queue).toEqual(['a', 'b'])
  })

  it('a missed position comes back RETRY_GAP tasks later until it is solved clean', () => {
    let r = newRound('l0o2', ['a', 'b', 'c', 'd', 'e', 'f'])
    r = afterTask(r, 2) // a missed
    expect(r.queue.indexOf('a', 1)).toBe(1 + RETRY_GAP)
    expect(comingBack(r)).toBe(1)
    while (r.queue[r.i] !== 'a') r = afterTask(r, 0)
    expect(isComeback(r)).toBe(true)
    r = afterTask(r, 0) // now clean
    expect(r.clean).toContain('a')
    expect(r.firstTry).toBe(RETRY_GAP) // b, c, d right away; a not on the first try
    expect(r.slips).toBe(2)
    while (!isDone(r)) r = afterTask(r, 0)
    expect(r.clean.sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  })

  it('near the end a missed position is put at the end, and it stops after MAX_COMEBACKS', () => {
    let r = newRound('l0o2', ['a'])
    let shown = 0
    while (!isDone(r)) {
      shown++
      r = afterTask(r, 1)
    }
    expect(shown).toBe(1 + MAX_COMEBACKS)
    expect(r.clean).toEqual([])
  })
})
