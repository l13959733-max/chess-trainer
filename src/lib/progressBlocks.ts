// "Progress" on the big card of the start page (Lu, 01.12.2026: "da sollte man den Fortschritt sehen" – and Lu's own
// rule from 07.11.: progress after games, not after time). Your last 20 rapid games against the 20 before: big
// mistakes per game, safe moves, games won, and the biggest weakness now – with arrows that only point when the
// change is bigger than the noise of 20 games. Mistake numbers count only games Hoppy checked.
import type { PGame } from './progressStats'
import { categoryOf } from './progressKinds'
import type { Category } from './weakness'

export const BLOCK = 20
export const MIN_CHECKED = 8 // fewer checked games in a block say nothing about mistakes

export interface Block {
  games: PGame[]
  won: number // %
  checked: number
  perGame: number | null // big mistakes per checked game
  safe: number | null // average % of safe moves
  kinds: Map<Category, number> // in how many checked games each kind happened (the catch-all left out)
}

export function blockOf(gs: PGame[]): Block {
  const checked = gs.filter((g) => g.analysed)
  const safes = checked.map((g) => g.safe).filter((x): x is number => x != null)
  const kinds = new Map<Category, number>()
  for (const g of checked) for (const c of new Set(g.mistakes.map((m) => categoryOf(m.kind)))) if (c !== 'other') kinds.set(c, (kinds.get(c) ?? 0) + 1)
  const enough = checked.length >= MIN_CHECKED
  return {
    games: gs,
    won: gs.length ? (100 * gs.filter((g) => g.result === 'w').length) / gs.length : 0,
    checked: checked.length,
    perGame: enough ? checked.reduce((s, g) => s + g.mistakes.length, 0) / checked.length : null,
    safe: enough && safes.length ? safes.reduce((a, b) => a + b, 0) / safes.length : null,
    kinds: enough ? kinds : new Map(),
  }
}

// the last 20 games and the 20 before (oldest first in, any order)
export function blocks(G: PGame[], size = BLOCK): { now: Block; before: Block | null } {
  const sorted = [...G].sort((a, b) => a.t - b.t)
  const now = sorted.slice(-size)
  const before = sorted.slice(-2 * size, -size)
  return { now: blockOf(now), before: before.length >= size / 2 ? blockOf(before) : null }
}

export type Trend = 'better' | 'worse' | 'same' | null
// lower is better for mistakes; a change smaller than `noise` is "about the same"
export function trend(now: number | null, before: number | null | undefined, lowerIsBetter: boolean, noise: number): Trend {
  if (now == null || before == null) return null
  const d = now - before
  if (Math.abs(d) < noise) return 'same'
  return (d < 0) === lowerIsBetter ? 'better' : 'worse'
}

export interface Weakness {
  category: Category
  now: number // games of the last 20 checked ones with this kind
  of: number
  before: number | null
  beforeOf: number | null
  trend: Trend
}
export function weakestNow(b: { now: Block; before: Block | null }): Weakness | null {
  const top = [...b.now.kinds.entries()].sort((x, y) => y[1] - x[1])[0]
  if (!top) return null
  const before = b.before && b.before.checked >= MIN_CHECKED ? b.before.kinds.get(top[0]) ?? 0 : null
  const share = (n: number, of: number) => n / Math.max(of, 1)
  return {
    category: top[0],
    now: top[1],
    of: b.now.checked,
    before,
    beforeOf: before == null ? null : b.before!.checked,
    trend: before == null ? null : trend(share(top[1], b.now.checked), share(before, b.before!.checked), true, 0.1),
  }
}

// the rating after every game, thinned out to at most `max` points for a small line
export function ratingLine(G: PGame[], max = 60): { t: number; r: number }[] {
  const sorted = [...G].sort((a, b) => a.t - b.t)
  if (sorted.length <= max) return sorted.map((g) => ({ t: g.t, r: g.rating }))
  const step = (sorted.length - 1) / (max - 1)
  return Array.from({ length: max }, (_, i) => sorted[Math.round(i * step)]).map((g) => ({ t: g.t, r: g.rating }))
}
