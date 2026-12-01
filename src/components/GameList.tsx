import { useMemo, useState } from 'react'
import { go } from '../hooks/useHashRoute'
import { useAnalyzer } from '../hooks/useAnalyzer'
import { useGames } from '../hooks/useGames'
import type { Puzzle } from '../lib/db'

// Under the big card when "All" is chosen (Lu, 01.12.2026: "bei All unter der Card die Liste wie bei Your games"):
// every rapid game, newest first – result, opponent, opening, safe moves and how many mistakes to fix – with the
// same filters as Your games. A game opens its full analysis (#/last-game/<uuid>).
const PAGE = 20

export function GameList({ player, puzzles }: { player: string; puzzles: Puzzle[] }) {
  const analyzer = useAnalyzer()
  const { G } = useGames(player, puzzles, analyzer.analyzed)
  const [filter, setFilter] = useState<'all' | 'l' | 'm'>('all')
  const [n, setN] = useState(PAGE)
  const rows = useMemo(() => (G ? [...G].sort((a, b) => b.t - a.t) : []), [G])
  const shown = rows.filter((g) => filter === 'all' || (filter === 'l' ? g.result === 'l' : g.mistakes.length > 0))
  if (!G) return null

  return (
    <section className="gl">
      <div className="gl-hd">
        <h2>All your games <small>· {rows.length}</small></h2>
        <div className="gl-filt" role="tablist" aria-label="Which games">
          {([['all', 'All'], ['l', 'Losses'], ['m', 'With mistakes']] as const).map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => { setFilter(k); setN(PAGE) }}>{t}</button>
          ))}
        </div>
      </div>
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
      {!shown.length && <p className="lg-note">No game here.</p>}
      {shown.length > n && <button type="button" className="gl-more" onClick={() => setN(n + PAGE)}>Show {Math.min(PAGE, shown.length - n)} more · {shown.length - n} left</button>}
    </section>
  )
}
