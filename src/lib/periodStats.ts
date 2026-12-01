// The analysis of a stretch of games (Lu, 01.12.2026: "Zeiträume durchwischen" – the big card on the start page
// goes from the last game to the last 10, the last month and all games, every side in the same look as the
// analysis of one game). From what the app already has per game (lib/progressStats PGame): results, rating,
// openings, and – for the games Hoppy checked – the big mistakes with their kind and phase.
import type { Kind, PGame } from './progressStats'
import { KIND } from './progressStats'
import { CATEGORY, type Category } from './weakness'

export type Period = 'ten' | 'month' | 'all'
export const PERIODS: { key: Period; tab: string; title: string }[] = [
  { key: 'ten', tab: '10 games', title: 'Your last 10 games' },
  { key: 'month', tab: 'Month', title: 'The last 30 days' },
  { key: 'all', tab: 'All', title: 'All your games' },
]
const DAY = 86400

export function pickPeriod(G: PGame[], p: Period, now = Date.now() / 1000): PGame[] {
  const sorted = [...G].sort((a, b) => a.t - b.t)
  if (p === 'ten') return sorted.slice(-10)
  if (p === 'month') return sorted.filter((g) => g.t >= now - 30 * DAY)
  return sorted
}

const CAT_OF = Object.fromEntries(Object.entries(KIND).map(([c, k]) => [k, c])) as Record<Kind, Category>
export const categoryOf = (k: Kind): Category => CAT_OF[k]

export interface OpeningScore {
  family: string
  games: number
  points: number // win 1, draw ½
}
export interface PeriodSummary {
  games: number
  won: number
  lost: number
  drawn: number
  from: number | null // first and last rating
  to: number | null
  checked: number // games Hoppy checked – the mistake numbers count only these
  mistakes: number
  perGame: number | null
  safe: number | null // average % of safe moves in the checked games
  family: { opponent: number; chance: number; other: number }
  phase: { opening: number; middlegame: number; endgame: number }
  top: { category: Category; n: number } | null // the most common concrete kind (never the catch-all)
  most: OpeningScore | null // the opening played most
  worst: OpeningScore | null // the one with the fewest points (at least 3 games), if it is not the most played
  uuids: string[] // checked games with mistakes – their mistakes become the exercises
}

export function summarize(gs: PGame[]): PeriodSummary {
  const checked = gs.filter((g) => g.analysed)
  const family = { opponent: 0, chance: 0, other: 0 }
  const phase = { opening: 0, middlegame: 0, endgame: 0 }
  const kinds = new Map<Category, number>()
  for (const g of checked)
    for (const m of g.mistakes) {
      const c = categoryOf(m.kind)
      family[CATEGORY[c].family]++
      phase[m.phase === 'o' ? 'opening' : m.phase === 'e' ? 'endgame' : 'middlegame']++
      if (c !== 'other') kinds.set(c, (kinds.get(c) ?? 0) + 1)
    }
  const mistakes = checked.reduce((s, g) => s + g.mistakes.length, 0)
  const safes = checked.map((g) => g.safe).filter((x): x is number => x != null)
  const top = [...kinds.entries()].sort((a, b) => b[1] - a[1])[0]
  const op = new Map<string, OpeningScore>()
  for (const g of gs) {
    if (g.family === 'Unknown') continue
    const o = op.get(g.family) ?? { family: g.family, games: 0, points: 0 }
    o.games++
    o.points += g.result === 'w' ? 1 : g.result === 'd' ? 0.5 : 0
    op.set(g.family, o)
  }
  const ops = [...op.values()]
  const most = ops.sort((a, b) => b.games - a.games || b.points - a.points)[0] ?? null
  const worst = ops.filter((o) => o.games >= 3 && o !== most).sort((a, b) => a.points / a.games - b.points / b.games)[0] ?? null
  return {
    games: gs.length,
    won: gs.filter((g) => g.result === 'w').length,
    lost: gs.filter((g) => g.result === 'l').length,
    drawn: gs.filter((g) => g.result === 'd').length,
    from: gs[0]?.rating ?? null,
    to: gs[gs.length - 1]?.rating ?? null,
    checked: checked.length,
    mistakes,
    perGame: checked.length ? mistakes / checked.length : null,
    safe: safes.length ? safes.reduce((a, b) => a + b, 0) / safes.length : null,
    family,
    phase,
    top: top ? { category: top[0], n: top[1] } : null,
    most,
    worst: worst && most && worst.points / worst.games < most.points / most.games ? worst : null,
    uuids: checked.filter((g) => g.mistakes.length).map((g) => g.uuid),
  }
}
