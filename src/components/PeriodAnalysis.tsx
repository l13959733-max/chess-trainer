import { useMemo } from 'react'
import { DoubleRing, type RingPart } from './RingChart'
import { go } from '../hooks/useHashRoute'
import { useAnalyzer } from '../hooks/useAnalyzer'
import { useGames } from '../hooks/useGames'
import { analyzeOnly } from '../lib/analyzer'
import type { Puzzle } from '../lib/db'
import { PERIODS, pickPeriod, summarize, type Period } from '../lib/periodStats'
import { CATEGORY } from '../lib/weakness'

// One period on the big card of the start page (Lu, 01.12.2026: "Zeiträume durchwischen" – last game → 10 games →
// month → all, every side in the same look as the analysis of one game): results and rating, the opening you
// played most, the double ring of the big mistakes (outside: what kind, inside: when), the biggest weakness with
// its rule, and exercises made from exactly these games. Mistake numbers only count games Hoppy checked.

const FAMILIES = [
  { key: 'opponent', label: 'Their chance not seen', color: '#ef4a5a' },
  { key: 'chance', label: 'Own chance missed', color: '#8a5cf6' },
  { key: 'other', label: 'Slower mistakes', color: '#b9b3c9' },
] as const
const PHASES = [
  { key: 'opening', title: 'Opening', color: '#ffc531' },
  { key: 'middlegame', title: 'Middlegame', color: '#4fc414' },
  { key: 'endgame', title: 'Endgame', color: '#2ea7f0' },
] as const
const MAX_LINK = 40 // more games than this: the exercise is the biggest weakness instead of a list of games

export function PeriodAnalysis({ player, puzzles, period }: { player: string; puzzles: Puzzle[]; period: Period }) {
  const analyzer = useAnalyzer()
  const { G, games, failed } = useGames(player, puzzles, analyzer.analyzed)
  const gs = useMemo(() => (G ? pickPeriod(G, period) : []), [G, period])
  const s = useMemo(() => summarize(gs), [gs])
  const running = analyzer.status === 'running' || analyzer.status === 'loading'
  const meta = PERIODS.find((p) => p.key === period)!

  if (!G) return <p className="lg-note">{failed ? 'chess.com did not answer. Try again later.' : 'Loading your games from chess.com …'}</p>
  if (!gs.length) return <p className="lg-note">No rapid games in this time.</p>

  const outer: RingPart[] = FAMILIES.map((f) => ({ label: f.label, n: s.family[f.key], color: f.color }))
  const inner: RingPart[] = PHASES.map((ph) => ({ label: ph.title, n: s.phase[ph.key], color: ph.color }))
  const unchecked = gs.filter((g) => !g.analysed).map((g) => g.uuid)
  const mine = puzzles.filter((p) => p.source !== 'bot')
  const inPeriod = new Set(s.uuids)
  const toPractise = mine.filter((p) => inPeriod.has(p.gameUuid)).length
  const topCount = s.top ? mine.filter((p) => p.category === s.top!.category).length : 0
  const diff = s.from != null && s.to != null ? s.to - s.from : null
  const pts = (o: { games: number; points: number }) => Math.round((100 * o.points) / o.games)

  function check() {
    const set = new Set(unchecked)
    const list = (games ?? []).filter((g) => set.has(g.uuid))
    if (list.length) void analyzeOnly(list)
  }

  return (
    <>
      <div className="lg-head">
        <b>{meta.title}</b>
        <small>
          {s.games} games · {s.won} won · {s.lost} lost{s.drawn ? ` · ${s.drawn} draw${s.drawn === 1 ? '' : 's'}` : ''}
          {diff != null && s.games > 1 ? ` · Rapid ${s.from} → ${s.to} (${diff >= 0 ? '+' : ''}${diff})` : ''}
        </small>
      </div>

      {s.most && (
        <div className="lg-open">
          <span aria-hidden="true">♟</span>
          <span>
            <b>{s.most.family}</b>
            <small>Most played · {s.most.games} {s.most.games === 1 ? 'game' : 'games'} · {pts(s.most)}% of the points{s.worst ? ` · hardest: ${s.worst.family} (${pts(s.worst)}%)` : ''}</small>
          </span>
        </div>
      )}

      {unchecked.length > 0 && (
        <div className="hbd-check">
          <span>Hoppy has checked {s.checked} of {s.games} games{unchecked.length > 20 ? ` · about ${Math.ceil((unchecked.length * 6) / 60)} min` : ''}</span>
          {running ? <i><em style={{ width: `${(100 * analyzer.analyzed) / Math.max(analyzer.total, 1)}%` }} /></i> : <button type="button" onClick={check}>Check</button>}
        </div>
      )}

      {s.checked > 0 && (
        <button type="button" className="lg-rings" onClick={() => go('my-habits')} aria-label="Open My habits">
          <DoubleRing outer={outer} inner={inner} center={s.perGame == null ? '–' : s.perGame.toFixed(1)} sub="per game" label={`Outside: ${outer.map((o) => `${o.n} ${o.label}`).join(', ')}. Inside: ${inner.map((o) => `${o.label} ${o.n}`).join(', ')}`} />
          <span className="lg-legend">
            {FAMILIES.map((f) => (
              <span key={f.key}><i style={{ background: f.color }} /><b>{s.family[f.key]}</b>{f.label}</span>
            ))}
            <span className="lg-phases">
              {PHASES.map((ph) => <em key={ph.key}><i style={{ background: ph.color }} />{ph.title} {s.phase[ph.key]}</em>)}
            </span>
            {s.safe != null && <span className="lg-acc"><b>{Math.round(s.safe)}%</b> safe moves <small>· {s.checked} checked games</small></span>}
          </span>
        </button>
      )}

      {s.top ? (
        <div className="lg-tip">
          <span aria-hidden="true">💡</span>
          <span><b>Biggest weakness: {CATEGORY[s.top.category].title} · {s.top.n}×</b>{CATEGORY[s.top.category].rule}</span>
        </div>
      ) : s.checked > 0 ? (
        <div className="lg-tip"><span aria-hidden="true">🎉</span><span><b>No big mistakes</b>Well played in these games.</span></div>
      ) : null}

      <div className="lg-do">
        {toPractise > 0 && s.uuids.length <= MAX_LINK && (
          <button type="button" className="lg-go" onClick={() => go('puzzles/games/' + s.uuids.join(','))}>🎯 Practise these {toPractise}</button>
        )}
        {s.top && topCount > 0 && (
          <button type="button" className={s.uuids.length > MAX_LINK ? 'lg-go' : 'lg-more'} onClick={() => go('puzzles/' + s.top!.category)}>
            {s.uuids.length > MAX_LINK ? `🎯 Train: ${CATEGORY[s.top.category].title.toLowerCase()}` : <>More: {CATEGORY[s.top.category].title.toLowerCase()} <small>· {topCount}</small></>}
          </button>
        )}
        <button type="button" className="lg-full" onClick={() => go('my-habits')}>My habits ›</button>
      </div>
    </>
  )
}
