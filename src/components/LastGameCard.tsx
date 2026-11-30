import { useEffect, useState } from 'react'
import { DoubleRing, type RingPart } from './RingChart'
import { go } from '../hooks/useHashRoute'
import { recentRapid } from '../lib/analyzer'
import type { ChessComGame } from '../lib/chesscom'
import { putPuzzle, type Puzzle } from '../lib/db'
import { loadReview, momentPuzzles, reviewShared, type MomentKind, type Review } from '../lib/review'
import { CATEGORY, phaseOf, type Category } from '../lib/weakness'
import { openingName } from '../lib/progressStats'

// The big card on top of the start page (Lu, 30.11.2026: "ganz oben in die große Karte – nicht mehr die World Map,
// sondern eine ausführliche Analyse von meinem letzten Spiel auf chess.com, Verbesserungsvorschläge und Übungen
// speziell, mit den Ringdiagrammen"). Everything here already exists in the app: the check of every move
// (lib/review.ts, the same as #/last-game), the double ring (as on My weaknesses: outside what kind, inside when),
// Hoppy's tips from the kinds of mistakes, and the game's mistakes as puzzles. "Full analysis" opens #/last-game.

const DEPTH = 14 // the same depth as #/last-game, so both share one check
const GAMES = 10 // how far back you can pick
const DRAWN = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']
const KINDS: { key: MomentKind; one: string; many: string; color: string }[] = [
  { key: 'blunder', one: 'Blunder', many: 'Blunders', color: '#ef4a5a' },
  { key: 'mistake', one: 'Mistake', many: 'Mistakes', color: '#8a5cf6' },
  { key: 'inaccuracy', one: 'Inaccuracy', many: 'Inaccuracies', color: '#b9b3c9' },
]
const PHASES = [
  { key: 'opening', title: 'Opening', color: '#ffc531' },
  { key: 'middlegame', title: 'Middlegame', color: '#4fc414' },
  { key: 'endgame', title: 'Endgame', color: '#2ea7f0' },
] as const

export function LastGameCard({ player, puzzles, onPuzzlesAdded }: { player: string; puzzles: Puzzle[]; onPuzzlesAdded: () => void }) {
  const [games, setGames] = useState<ChessComGame[] | undefined>(undefined) // undefined = loading
  const [pick, setPick] = useState(0) // Lu, 30.11.: "weiter zurückgehen und die Partie auswählen" – 0 = the newest
  const [failed, setFailed] = useState(false)
  const [checked, setChecked] = useState<Record<string, Review>>({}) // checked during this visit
  const [busy, setBusy] = useState<{ uuid: string; ply: number; plies: number } | null>(null)

  useEffect(() => {
    let gone = false
    recentRapid(player, GAMES)
      .then((g) => !gone && setGames(g))
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
    }
  }, [player])

  const game = games ? games[pick] ?? null : undefined // undefined = loading, null = none
  // read from this phone if checked before, else Hoppy checks it now (shared with #/last-game – never twice)
  const review = game ? checked[game.uuid] ?? loadReview(game.uuid, DEPTH) : null
  const needs = !!game && !review
  useEffect(() => {
    if (!needs || !game) return
    let gone = false
    const run = reviewShared(game, player, DEPTH, (ply, plies) => !gone && setBusy({ uuid: game.uuid, ply, plies }))
    run.done
      .then((r) => !gone && setChecked((c) => ({ ...c, [r.uuid]: r })))
      .catch(() => !gone && setFailed(true))
      .finally(() => !gone && setBusy(null))
    return () => {
      gone = true
      run.leave()
    }
  }, [needs, game, player])

  // "Practise these mistakes": the moments become puzzles (in your repetitions too), then a round of only them
  const toPractise = review ? momentPuzzles(review, player) : []
  const [waiting, setWaiting] = useState<string | null>(null)
  const loaded = !!waiting && toPractise.length > 0 && toPractise.every((p) => puzzles.some((x) => x.id === p.id))
  useEffect(() => {
    if (loaded && waiting) go('puzzles/game/' + encodeURIComponent(waiting))
  }, [loaded, waiting])
  async function practise() {
    if (!review || !toPractise.length) return
    await Promise.all(toPractise.map((p) => putPuzzle(puzzles.find((x) => x.id === p.id) ? { ...puzzles.find((x) => x.id === p.id)!, ...p } : p)))
    setWaiting(review.uuid)
    onPuzzlesAdded()
  }

  // the full analysis opens on the game picked here
  const open = () => go(game ? 'last-game/' + encodeURIComponent(game.uuid) : 'last-game')
  const prog = busy && busy.uuid === game?.uuid ? busy : null
  const title = pick === 0 ? '🔎 Your last game' : '🔎 An earlier game'

  // your last games as a strip to swipe through (Lu, 30.11.: "eine kleine Durchscrollmöglichkeit")
  const strip = games && games.length > 1 && (
    <div className="lg-pick" role="group" aria-label="Pick one of your games" onClick={(e) => e.stopPropagation()}>
      {games.map((g, i) => {
        const me = g.white.username.toLowerCase() === player.toLowerCase() ? g.white : g.black
        const opp = me === g.white ? g.black : g.white
        const r = me.result === 'win' ? 'win' : DRAWN.includes(me.result) ? 'draw' : 'loss'
        const seen = !!(checked[g.uuid] ?? loadReview(g.uuid, DEPTH))
        return (
          <button key={g.uuid} type="button" className={`lg-chip ${r}`} aria-pressed={pick === i} onClick={() => setPick(i)}>
            <span className="lg-chip-r"><i />{r === 'win' ? 'Won' : r === 'draw' ? 'Draw' : 'Lost'}</span>
            <small>vs {opp.username}</small>
            <em>{i === 0 ? 'Latest' : new Date(g.end_time * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}{seen ? ' · ✓' : ''}</em>
          </button>
        )
      })}
    </div>
  )

  if (!review) {
    return (
      <div className="lg-card" role="button" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
        <div className="lg-top"><h3>{title}</h3></div>
        {strip}
        {failed ? (
          <p className="lg-note">chess.com did not answer. Tap to try again.</p>
        ) : game === null ? (
          <p className="lg-note">No finished rapid game on chess.com yet. Play one – Hoppy checks it here.</p>
        ) : game ? (
          <div className="lg-busy">
            <b>Hoppy checks every move …</b>
            <i><em style={{ width: `${(100 * (prog?.ply ?? 0)) / Math.max(prog?.plies ?? 1, 1)}%` }} /></i>
            <small>{prog ? `Move ${Math.ceil((prog.ply + 1) / 2)} of ${Math.ceil(prog.plies / 2)}` : 'Starting'} · stays saved on this phone</small>
          </div>
        ) : (
          <p className="lg-note">Loading your last game from chess.com …</p>
        )}
      </div>
    )
  }

  const total = review.moments.length
  const outer: RingPart[] = KINDS.map((k) => ({ label: k.many, n: review.counts[k.key], color: k.color }))
  const inner: RingPart[] = PHASES.map((ph) => ({ label: ph.title, n: review.moments.filter((m) => m.phase === ph.key).length, color: ph.color }))
  const tip = review.tips[0]
  const tipCat = tip ? (Object.keys(CATEGORY) as Category[]).find((c) => CATEGORY[c].title === tip.title) : undefined
  // more of the same kind from all your games – only when there are some, and never the catch-all "other"
  const sameKind = tipCat && tipCat !== 'other' ? puzzles.filter((p) => p.category === tipCat && p.source !== 'bot').length : 0
  // the phase where most went wrong → an exercise for it (also when the game had only inaccuracies, which are too
  // small to become puzzles): in the opening your own lines with this colour, later your mistakes from that phase
  const topPhase = total ? PHASES.map((ph) => ({ ...ph, n: inner.find((x) => x.label === ph.title)!.n })).sort((a, b) => b.n - a.n)[0] : undefined
  const phaseCount = topPhase && topPhase.key !== 'opening' ? puzzles.filter((p) => p.source !== 'bot' && phaseOf(p.fen) === topPhase.key).length : 0
  // the biggest moment: the one that lost the most
  const worst = review.moments.length ? [...review.moments].sort((a, b) => b.loss - a.loss)[0] : undefined
  const opening = game ? openingName(game.pgn) : null
  const res = review.result === 'win' ? 'You won' : review.result === 'draw' ? 'Draw' : 'You lost'
  const date = new Date(review.endTime * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

  return (
    <div className={`lg-card ${review.result}`}>
      <div className="lg-top">
        <h3>{title}</h3>
        <a href={review.url} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()}>chess.com ›</a>
      </div>
      {strip}
      <div className="lg-head">
        <b>{res}</b>
        <small>{review.side === 'w' ? 'White' : 'Black'} vs {review.opponent} ({review.oppRating}) · {date} · {review.how}</small>
      </div>

      {/* the opening of the game, as chess.com names it (Lu, 30.11.: "welche Opening ich benutzt habe") */}
      {opening && (
        <div className="lg-open">
          <span aria-hidden="true">{review.side === 'w' ? '♔' : '♚'}</span>
          <span><b>{opening.family}</b>{opening.variation && <small>{opening.variation}</small>}</span>
        </div>
      )}

      <button type="button" className="lg-rings" onClick={open} aria-label="Open the full analysis">
        <DoubleRing outer={outer} inner={inner} center={total} sub={total === 1 ? 'key moment' : 'key moments'} label={`Outside: ${outer.map((o) => `${o.n} ${o.label}`).join(', ')}. Inside: ${inner.map((o) => `${o.label} ${o.n}`).join(', ')}`} />
        <span className="lg-legend">
          {KINDS.map((k) => (
            <span key={k.key}><i style={{ background: k.color }} /><b>{review.counts[k.key]}</b>{review.counts[k.key] === 1 ? k.one : k.many}</span>
          ))}
          <span className="lg-phases">
            {PHASES.map((ph) => <em key={ph.key}><i style={{ background: ph.color }} />{ph.title} {inner.find((x) => x.label === ph.title)!.n}</em>)}
          </span>
          <span className="lg-acc"><b>{review.accuracy == null ? '–' : Math.round(review.accuracy)}%</b> accuracy <small>· {review.opponent} {review.oppAccuracy == null ? '–' : Math.round(review.oppAccuracy)}%</small></span>
        </span>
      </button>

      {tip ? (
        <div className="lg-tip">
          <span aria-hidden="true">💡</span>
          <span><b>{tip.title}{tip.n > 1 ? ` · ${tip.n}×` : ''}</b>{tip.rule}</span>
        </div>
      ) : (
        <div className="lg-tip"><span aria-hidden="true">🎉</span><span><b>No real mistakes</b>Well played – keep checking every move like this.</span></div>
      )}
      {worst && (
        <button type="button" className="lg-worst" onClick={open}>
          <span className="lg-tag">Biggest moment</span>
          <span><b>{worst.label}</b>{worst.better ? <> · better <b className="lg-san">{worst.better}</b></> : null}</span>
          <span aria-hidden="true">›</span>
        </button>
      )}

      <div className="lg-do">
        {toPractise.length > 0 && (
          <button type="button" className="lg-go" onClick={practise} disabled={!!waiting}>
            {waiting ? 'Getting them ready …' : toPractise.length === 1 ? '🎯 Practise this mistake' : `🎯 Practise these ${toPractise.length}`}
          </button>
        )}
        {sameKind > 0 && tipCat && (
          <button type="button" className="lg-more" onClick={() => go('puzzles/' + tipCat)}>
            More: {CATEGORY[tipCat].title.toLowerCase()} <small>· {sameKind} from your games</small>
          </button>
        )}
        {topPhase?.key === 'opening' && (
          <button type="button" className="lg-more" onClick={() => go(review.side === 'w' ? 'white' : 'black')}>
            {review.side === 'w' ? '♔ Your White openings' : '♚ Your Black openings'} <small>· {topPhase.n} of {total} in the opening</small>
          </button>
        )}
        {topPhase && phaseCount > 0 && (
          <button type="button" className="lg-more" onClick={() => go('puzzles/phase/' + topPhase.key)}>
            {topPhase.title} round <small>· {phaseCount} from your games</small>
          </button>
        )}
        <button type="button" className="lg-full" onClick={open}>Full analysis ›</button>
      </div>
    </div>
  )
}
