import { useMemo } from 'react'
import { go } from '../hooks/useHashRoute'
import { useAnalyzer } from '../hooks/useAnalyzer'
import { useGames } from '../hooks/useGames'
import { analyzeOnly, recentRapid } from '../lib/analyzer'
import type { Puzzle } from '../lib/db'
import { WINDOW, habitResults, type HabitResult } from '../lib/habits'

// "All games" – the second side of the big card on the start page (Lu, 01.12.: "von der letzten Partie zu ALL
// rüberwischen, eine Analyse über den ganzen Zeitraum; besser direkt sehen, was los ist"). Every habit in one
// line: how often it went wrong in your last 20 rapid games, the last 10 games as dots, better or worse than
// before. Worst first. A line opens that habit in My habits.

export function HabitBoard({ player, puzzles }: { player: string; puzzles: Puzzle[] }) {
  const analyzer = useAnalyzer()
  const { G, failed } = useGames(player, puzzles, analyzer.analyzed)
  const results = useMemo(() => (G ? habitResults(G) : []), [G])
  const recent = G ? G.slice(-WINDOW) : []
  const checked = recent.filter((g) => g.analysed).length
  const running = analyzer.status === 'running' || analyzer.status === 'loading'
  const clean = results.find((r) => r.def.id === 'clean')
  const rate = (r: HabitResult) => r.kept / r.of
  const rows = results.filter((r) => r.def.id !== 'clean').sort((a, b) => Number(a.good) - Number(b.good) || rate(a) - rate(b))

  if (!G) return <p className="lg-note">{failed ? 'chess.com did not answer. Try again later.' : 'Loading your games from chess.com …'}</p>

  return (
    <div className="hbd">
      {clean && (
        <div className="hbd-goal">
          <b>{clean.kept}<small>/{clean.of}</small></b>
          <span>games without a big mistake<small>your last {clean.of} rapid games{clean.before ? ` · before: ${clean.before.kept}/${clean.before.of}` : ''}</small></span>
        </div>
      )}
      {checked < recent.length && (
        <div className="hbd-check">
          <span>Hoppy has checked {checked} of {recent.length} games{checked < 8 ? ' – the mistake habits need 8' : ''}</span>
          {running ? <i><em style={{ width: `${(100 * analyzer.analyzed) / Math.max(analyzer.total, 1)}%` }} /></i> : <button type="button" onClick={() => void recentRapid(player, WINDOW).then((g) => { if (g.length) void analyzeOnly(g) })}>Check</button>}
        </div>
      )}
      <div className="hbd-rows">
        {rows.map((r) => {
          const broken = r.of - r.kept
          return (
            <button key={r.def.id} type="button" className={`hbd-row ${r.good ? 'good' : 'bad'}`} onClick={() => go('my-habits/' + r.def.id)}>
              <span className="hbd-ic" aria-hidden="true">{r.def.icon}</span>
              <span className="hbd-tx">
                <b>{r.def.title}</b>
                <small>{r.good ? `kept in ${r.kept} of ${r.of}` : `${r.def.broken} · ${broken} of ${r.of}`}</small>
              </span>
              <span className="hbd-dots" aria-label={`Last ${r.last.length} games: ${r.last.filter(Boolean).length} kept`}>
                {r.last.map((k, i) => <i key={i} className={k ? 'k' : 'x'} />)}
              </span>
              <span className={`hbd-tr ${r.trend ?? ''}`} aria-label={r.trend === 'up' ? 'better than before' : r.trend === 'down' ? 'worse than before' : 'about the same'}>{r.trend === 'up' ? '↗' : r.trend === 'down' ? '↘' : '·'}</span>
            </button>
          )
        })}
      </div>
      {G && !rows.length && <p className="lg-note">Not enough games yet – a habit needs at least 8 games.</p>}
      <button type="button" className="lg-full hbd-open" onClick={() => go('my-habits')}>My habits – how to train them ›</button>
    </div>
  )
}
