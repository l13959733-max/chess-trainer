import { useMemo, useState } from 'react'
import { go } from '../hooks/useHashRoute'
import { useAnalyzer } from '../hooks/useAnalyzer'
import { useGames } from '../hooks/useGames'
import type { Puzzle } from '../lib/db'

// Under the big card when "All" is chosen (Lu, 01.12.2026: "bei All unter der Card die Liste wie bei Your games"):
// every rapid game, newest first – result, opponent, opening, safe moves and how many mistakes to fix – with the
// same filters as Your games. A game opens its full analysis (#/last-game/<uuid>).
// Lu, 01.12.: also the games you won, and the ones you played really well ("Best": checked games with at least
// 95 % safe moves, the best first).
const PAGE = 20
const BEST = 95
type Filter = 'all' | 'w' | 'l' | 'best' | 'm'
const FILTERS: [Filter, string][] = [['all', 'All'], ['w', 'Wins'], ['l', 'Losses'], ['best', 'Best'], ['m', 'With mistakes']]

export function GameList({ player, puzzles }: { player: string; puzzles: Puzzle[] }) {
  const analyzer = useAnalyzer()
  const { G } = useGames(player, puzzles, analyzer.analyzed)
  const [filter, setFilter] = useState<Filter>('all')
  const [n, setN] = useState(PAGE)
  const rows = useMemo(() => (G ? [...G].sort((a, b) => b.t - a.t) : []), [G])
  const keep = (g: (typeof rows)[number], f: Filter) =>
    f === 'all' ? true : f === 'w' ? g.result === 'w' : f === 'l' ? g.result === 'l' : f === 'best' ? g.analysed && (g.safe ?? 0) >= BEST : g.mistakes.length > 0
  const count = (f: Filter) => rows.filter((g) => keep(g, f)).length
  const shown = rows.filter((g) => keep(g, filter))
  if (filter === 'best') shown.sort((a, b) => (b.safe ?? 0) - (a.safe ?? 0) || b.t - a.t)
  if (!G) return null

  return (
    <section className="gl">
      <div className="gl-hd">
        <h2>All your games <small>· {rows.length}</small></h2>
        <div className="gl-filt" role="tablist" aria-label="Which games">
          {FILTERS.map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => { setFilter(k); setN(PAGE) }}>{t} <small>{count(k)}</small></button>
          ))}
        </div>
      </div>
      {filter === 'best' && <p className="gl-note">Games Hoppy checked with {BEST}% or more safe moves – your best first.</p>}
      <div className="gl-list">
        {shown.slice(0, n).map((g) => (
          <button key={g.uuid} type="button" className="gl-row" onClick={() => go('last-game/' + encodeURIComponent(g.uuid))}>
            <span className={`gl-res ${g.result}`}>{g.result === 'w' ? 'W' : g.result === 'l' ? 'L' : 'D'}</span>
            <span className="gl-tx">
              <b>vs {g.oppName} <small>({g.opp})</small></b>
              <small>{g.color === 'w' ? 'White' : 'Black'} · {g.family === 'Unknown' ? 'Rapid' : g.family} · {new Date(g.t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>
            </span>
            <span className="gl-st">
              <b>{g.safe == null ? '–' : `${Math.round(g.safe)}% safe`}</b>
              <i className={!g.analysed ? 'no' : g.mistakes.length ? '' : 'ok'}>{!g.analysed ? 'not checked' : g.mistakes.length ? `${g.mistakes.length} to fix` : 'clean'}</i>
            </span>
            <span className="gl-go" aria-hidden="true">›</span>
          </button>
        ))}
      </div>
      {!shown.length && <p className="lg-note">{filter === 'best' ? 'No game with 95% safe moves among the checked ones yet.' : 'No game here.'}</p>}
      {shown.length > n && <button type="button" className="gl-more" onClick={() => setN(n + PAGE)}>Show {Math.min(PAGE, shown.length - n)} more · {shown.length - n} left</button>}
    </section>
  )
}
