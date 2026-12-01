import { useMemo } from 'react'
import { go } from '../hooks/useHashRoute'
import { useAnalyzer } from '../hooks/useAnalyzer'
import { useGames } from '../hooks/useGames'
import { analyzeOnly } from '../lib/analyzer'
import type { Puzzle } from '../lib/db'
import { BLOCK, blocks, ratingLine, trend, weakestNow, type Trend } from '../lib/progressBlocks'
import { CATEGORY } from '../lib/weakness'
import { ConnectNote } from './ConnectNote'

// The "Progress" side of the big card on the start page (Lu, 01.12.2026: "da sollte man den Fortschritt sehen";
// progress after games, not after time – Lu, 07.11.). Your rating line, your last 20 games against the 20 before
// (big mistakes per game, safe moves, games won), the biggest weakness now and ONE button to train it. After the next
// 20 games this side shows whether the training worked. The list of all games sits under the card (GameList).

const ARROW: Record<NonNullable<Trend>, string> = { better: '↗ better', worse: '↘ worse', same: '→ same' }

export function ProgressSide({ player, puzzles }: { player: string; puzzles: Puzzle[] }) {
  const analyzer = useAnalyzer()
  const { G, games, failed } = useGames(player, puzzles, analyzer.analyzed)
  const b = useMemo(() => (G ? blocks(G) : null), [G])
  const line = useMemo(() => (G ? ratingLine(G) : []), [G])
  const w = b ? weakestNow(b) : null
  const running = analyzer.status === 'running' || analyzer.status === 'loading'

  if (!player) return <ConnectNote compact />
  if (!G || !b) return <p className="lg-note">{failed ? 'chess.com did not answer. Try again later.' : 'Loading your games from chess.com …'}</p>
  if (!b.now.games.length) return <p className="lg-note">No rapid games yet.</p>

  const first = line[0]
  const last = line[line.length - 1]
  const diff = last.r - first.r
  const since = new Date(first.t * 1000).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
  const forty = [...(b.before?.games ?? []), ...b.now.games]
  const unchecked = forty.filter((g) => !g.analysed).map((g) => g.uuid)
  const rows: { label: string; before: string; now: string; t: Trend }[] = [
    { label: 'Big mistakes per game', before: fmt(b.before?.perGame, 1), now: fmt(b.now.perGame, 1), t: trend(b.now.perGame, b.before?.perGame, true, 0.3) },
    { label: 'Safe moves', before: pct(b.before?.safe), now: pct(b.now.safe), t: trend(b.now.safe, b.before?.safe, false, 1) },
    { label: 'Games won', before: pct(b.before?.won), now: pct(b.now.won), t: trend(b.now.won, b.before?.won, false, 10) },
  ]
  const train = w ? puzzles.filter((p) => p.source !== 'bot' && p.category === w.category).length : 0

  function check() {
    const set = new Set(unchecked)
    const list = (games ?? []).filter((g) => set.has(g.uuid))
    if (list.length) void analyzeOnly(list)
  }

  return (
    <>
      <div className="pg-rating">
        <div>
          <small>Rapid</small>
          <b>{last.r}</b>
          <span className={diff >= 0 ? 'up' : 'down'}>{diff >= 0 ? '↗ +' : '↘ '}{diff} since {since}</span>
        </div>
        <Spark points={line.map((p) => p.r)} />
      </div>

      <div className="pg-cmp">
        <h4>Your last {b.now.games.length} games <small>vs the {b.before?.games.length ?? 0} before</small></h4>
        {rows.map((r) => (
          <div key={r.label} className="pg-row">
            <span>{r.label}</span>
            <span className="pg-num">{r.before} → <b>{r.now}</b></span>
            <span className={`pg-t ${r.t ?? ''}`}>{r.t ? ARROW[r.t] : ''}</span>
          </div>
        ))}
      </div>

      {unchecked.length > 0 && (
        <div className="hbd-check">
          <span>Hoppy has checked {forty.length - unchecked.length} of these {forty.length} games</span>
          {running ? <i><em style={{ width: `${(100 * analyzer.analyzed) / Math.max(analyzer.total, 1)}%` }} /></i> : <button type="button" onClick={check}>Check</button>}
        </div>
      )}

      {w && (
        <div className="lg-tip">
          <span aria-hidden="true">💡</span>
          <span>
            <b>Biggest weakness now: {CATEGORY[w.category].title}</b>
            In {w.now} of your last {w.of} games{w.before != null ? ` (before: ${w.before} of ${w.beforeOf})` : ''}{w.trend ? ` · ${ARROW[w.trend]}` : ''}. {CATEGORY[w.category].rule}
          </span>
        </div>
      )}

      <div className="lg-do">
        {w && train > 0 && <button type="button" className="lg-go" onClick={() => go('puzzles/' + w.category)}>🎯 Train: {CATEGORY[w.category].title.toLowerCase()}</button>}
        <button type="button" className="lg-full" onClick={() => go('my-habits')}>My habits ›</button>
      </div>
      <p className="pg-fine">Compared after every {BLOCK} games, not by time. Mistakes count only games Hoppy checked.</p>
    </>
  )
}

const fmt = (x: number | null | undefined, d: number) => (x == null ? '–' : x.toFixed(d))
const pct = (x: number | null | undefined) => (x == null ? '–' : `${Math.round(x)}%`)

// the rating after every game as a small line, the last point marked
function Spark({ points }: { points: number[] }) {
  if (points.length < 2) return null
  const W = 160
  const H = 52
  const lo = Math.min(...points)
  const hi = Math.max(...points)
  const span = Math.max(hi - lo, 1)
  const xy = points.map((r, i) => [(i / (points.length - 1)) * (W - 6) + 3, H - 4 - ((r - lo) / span) * (H - 8)] as const)
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const [ex, ey] = xy[xy.length - 1]
  return (
    <svg className="pg-spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Rating from ${points[0]} to ${points[points.length - 1]}, lowest ${lo}, highest ${hi}`}>
      <path d={`${d} L${ex.toFixed(1)} ${H} L3 ${H} Z`} className="area" />
      <path d={d} className="line" />
      <circle cx={ex} cy={ey} r="4" className="dot" />
    </svg>
  )
}
