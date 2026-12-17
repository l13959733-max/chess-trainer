import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ProgressSide } from './ProgressSide'
import { GameList } from './GameList'
import { DoubleRing, type RingPart } from './RingChart'
import { go } from '../hooks/useHashRoute'
import { recentRapid } from '../lib/analyzer'
import type { ChessComGame } from '../lib/chesscom'
import { putPuzzle, type Puzzle } from '../lib/db'
import { loadReview, momentPuzzles, reviewShared, type MomentKind, type Review } from '../lib/review'
import { CATEGORY, phaseOf, type Category } from '../lib/weakness'
import { KIND, buildGames, openingName } from '../lib/progressStats'
import { gameHabits } from '../lib/habits'
import { ConnectNote } from './ConnectNote'
import { MoveReplay } from './MoveReplay'
import { levelOf } from '../lib/gameLevel'
import { getName } from '../lib/profile'
import { challengeLink, share } from '../lib/together'

// The big card on top of the start page (Lu, 30.11.2026: "ganz oben in die große Karte – nicht mehr die World Map,
// sondern eine ausführliche Analyse von meinem letzten Spiel auf chess.com, Verbesserungsvorschläge und Übungen
// speziell, mit den Ringdiagrammen"). Everything here already exists in the app: the check of every move
// (lib/review.ts, the same as #/last-game), the double ring (as on My weaknesses: outside what kind, inside when),
// Hoppy's tips from the kinds of mistakes, and the game's mistakes as puzzles. "Full analysis" opens #/last-game.
// 01.12. (Lu): two sides – the last game, and Progress (ProgressSide: your last 20 games against the 20 before,
// the biggest weakness now, one button to train it); tabs on top or swiping. Under Progress: the list of all games.
// UX laws (Lu's reel, 01.12.): closure – the two sides are cards side by side that scroll with the finger, and the
// edge of the other one peeks in, so you see there is more; choice overload – one main button, the other exercises
// fold away.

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
  // Lu, 17.12. (Entwurf): what only "Full analysis" had is in the card now – every key moment opens right here
  const [openM, setOpenM] = useState<number | null>(null) // the moment whose explanation is open (its ply)
  const [boardM, setBoardM] = useState<number | null>(null) // the moment shown on the board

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

  const prog = busy && busy.uuid === game?.uuid ? busy : null
  type View = 'game' | 'progress'
  const ORDER: View[] = ['game', 'progress']
  // the side you picked stays when you come back (from an exercise, or when the page is drawn again)
  const [view, setView] = useState<View>(() => {
    try {
      const v = sessionStorage.getItem('hoppy-card-view') as View | null
      return v && ORDER.includes(v) ? v : 'game'
    } catch {
      return 'game'
    }
  })
  const [seenAll, setSeenAll] = useState(view !== 'game') // the period sides stay loaded once opened (one fetch of your games)
  const show = (v: View) => {
    setView(v)
    if (v !== 'game') setSeenAll(true)
    try {
      sessionStorage.setItem('hoppy-card-view', v)
    } catch {
      // only for this visit
    }
  }
  // the two sides scroll with the finger (closure: the other card peeks in at the edge); the side in view is the one
  // shown, and the deck takes the height of that side
  const deck = useRef<HTMLDivElement>(null)
  const [deckH, setDeckH] = useState<number | undefined>(undefined)
  const onDeckScroll = () => {
    const d = deck.current
    if (!d) return
    if (d.scrollLeft > 4 && !seenAll) setSeenAll(true) // load Progress as soon as you start to swipe
    const v: View = d.scrollLeft > (d.scrollWidth - d.clientWidth) / 2 ? 'progress' : 'game'
    if (v !== view) show(v)
  }
  const goTo = (v: View) => {
    show(v)
    deck.current?.scrollTo({ left: v === 'game' ? 0 : deck.current.scrollWidth, behavior: 'smooth' })
  }
  // back on the start page on the side you left (once, when the card first appears)
  const restored = useRef(false)
  useLayoutEffect(() => {
    if (restored.current || !deck.current) return
    restored.current = true
    if (view === 'progress') deck.current.scrollLeft = deck.current.scrollWidth
  })
  useEffect(() => {
    const d = deck.current
    const pane = d?.children[view === 'game' ? 0 : 1] as HTMLElement | undefined
    if (!pane) return
    const ro = new ResizeObserver(() => setDeckH(pane.offsetHeight))
    ro.observe(pane)
    return () => ro.disconnect()
  }, [view, seenAll])

  // your last games as a strip to swipe through (Lu, 30.11.: "eine kleine Durchscrollmöglichkeit")
  const strip = games && games.length > 1 && (
    <div className="lg-pick" role="group" aria-label="Pick one of your games" onClick={(e) => e.stopPropagation()}>
      {games.map((g, i) => {
        const me = g.white.username.toLowerCase() === player.toLowerCase() ? g.white : g.black
        const opp = me === g.white ? g.black : g.white
        const r = me.result === 'win' ? 'win' : DRAWN.includes(me.result) ? 'draw' : 'loss'
        const seen = !!(checked[g.uuid] ?? loadReview(g.uuid, DEPTH))
        return (
          <button key={g.uuid} type="button" className={`lg-chip ${r}`} aria-pressed={pick === i} onClick={() => { setPick(i); setOpenM(null); setBoardM(null) }}>
            <span className="lg-chip-r"><i />{r === 'win' ? 'Won' : r === 'draw' ? 'Draw' : 'Lost'}</span>
            <small>vs {opp.username}</small>
            <em>{i === 0 ? 'Latest' : new Date(g.end_time * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}{seen ? ' · ✓' : ''}</em>
          </button>
        )
      })}
      <button type="button" className="lg-chip lg-chip-all" onClick={() => go('games')}>
        <span className="lg-chip-r">All games ›</span>
        <small>every game, checked</small>
      </button>
    </div>
  )

  const tabs = (
    <div className="lg-tabs" role="tablist" aria-label="Which games">
      <button type="button" role="tab" aria-selected={view === 'game'} onClick={() => goTo('game')}>{pick === 0 ? 'Last game' : 'Earlier game'}</button>
      <button type="button" role="tab" aria-selected={view === 'progress'} onClick={() => goTo('progress')}>Progress</button>
    </div>
  )
  const card = (gamePane: React.ReactNode) => (
    <>
      {tabs}
      <div className="lg-deck" ref={deck} onScroll={onDeckScroll} style={{ height: deckH }}>
        <div className={`lg-card ${review?.result ?? ''}`} aria-hidden={view !== 'game'}>{gamePane}</div>
        <div className="lg-card all" aria-hidden={view !== 'progress'}>
          {seenAll ? <ProgressSide player={player} puzzles={puzzles} /> : <p className="lg-note">Your progress – swipe ›</p>}
        </div>
      </div>
      {/* Progress: the list of every game right under the card (Lu, 01.12.) */}
      {view === 'progress' && <GameList player={player} puzzles={puzzles} />}
    </>
  )

  if (!review) {
    return card(
      <>
        {player && strip}
        {!player ? (
          <ConnectNote compact />
        ) : failed ? (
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
      </>,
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
  // every key moment, the biggest first – three in view, the rest one tap away
  const byLoss = [...review.moments].sort((a, b) => b.loss - a.loss)
  const lvl = review.accuracy != null ? levelOf(review.accuracy, review.myRating) : null
  const opening = game ? openingName(game.pgn) : null
  const extras: { to: string; label: string; sub: string }[] = [
    ...(sameKind > 0 && tipCat ? [{ to: 'puzzles/' + tipCat, label: `More: ${CATEGORY[tipCat].title.toLowerCase()}`, sub: `${sameKind} from your games` }] : []),
    ...(topPhase?.key === 'opening' ? [{ to: review.side === 'w' ? 'white' : 'black', label: review.side === 'w' ? '♔ Your White openings' : '♚ Your Black openings', sub: `${topPhase.n} of ${total} in the opening` }] : []),
    ...(topPhase && phaseCount > 0 ? [{ to: 'puzzles/phase/' + topPhase.key, label: `${topPhase.title} round`, sub: `${phaseCount} from your games` }] : []),
  ]
  const rest = toPractise.length ? extras : extras.slice(1)
  const res = review.result === 'win' ? 'You won' : review.result === 'draw' ? 'Draw' : 'You lost'
  const date = new Date(review.endTime * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  // the habits of this game (Lu, 01.12.: "Threat not seen clever einbauen"): the same habits as My habits, judged on
  // this one game – its mistakes and blunders (the ones that become puzzles), its first moves and its clock
  const pg = game ? buildGames([game], player, [], [])[0] : undefined
  const habits = pg
    ? gameHabits({ ...pg, analysed: true, mistakes: toPractise.map((p) => ({ move: Math.floor(p.ply / 2) + 1, kind: KIND[p.category ?? 'other'], phase: 'm', clock: null })) }).sort((a, b) => Number(a.kept) - Number(b.kept))
    : []

  function moment(m: Review["moments"][number], biggest: boolean) {
    const isOpen = openM === m.ply
    const cls = m.kind === 'blunder' ? 'bad' : m.kind === 'mistake' ? 'mid' : 'soft'
    return (
      <div key={m.ply} className={`lg-m ${cls}`}>
        <button type="button" className="lg-mh" onClick={() => { setOpenM(isOpen ? null : m.ply); setBoardM(null) }} aria-expanded={isOpen}>
          <span className="lg-mt">{biggest ? 'Biggest' : KINDS.find((k) => k.key === m.kind)!.one}</span>
          <span className="lg-mx"><b>{m.label}</b>{m.better ? <> · better <b className="lg-san">{m.better}</b></> : null}</span>
          <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
        </button>
        {isOpen && (
          <div className="lg-mw">
            {m.why.map((x) => <p key={x}>{x}</p>)}
            {m.better && m.betterWhy.map((x) => <p key={x} className="lg-mb">{x}</p>)}
            {boardM === m.ply ? (
              <MoveReplay sans={m.line} orientation={review!.side === 'w' ? 'white' : 'black'} />
            ) : (
              <button type="button" className="lg-ml" onClick={() => setBoardM(m.ply)}>Show on the board</button>
            )}
            <button type="button" className="lg-ml" onClick={() => void share(`🤝 Can you find the better move? I played ${m.played} here…`, challengeLink({ fen: m.fen, best: [m.bestUci], played: m.played, from: getName() ?? 'A friend' }))}>🤝 Challenge a friend</button>
          </div>
        )}
      </div>
    )
  }

  return card(
    <>
      {strip}
      <div className="lg-head">
        <b>{res}<a className="lg-cc" href={review.url} target="_blank" rel="noopener">chess.com ›</a></b>
        <small>{review.side === 'w' ? 'White' : 'Black'} vs {review.opponent} ({review.oppRating}) · {date} · {review.how}</small>
      </div>

      {/* the opening of the game, as chess.com names it (Lu, 30.11.: "welche Opening ich benutzt habe") */}
      {opening && (
        <div className="lg-open">
          <span aria-hidden="true">{review.side === 'w' ? '♔' : '♚'}</span>
          <span><b>{opening.family}</b>{opening.variation && <small>{opening.variation}</small>}</span>
        </div>
      )}

      <div className="lg-rings">
        <DoubleRing outer={outer} inner={inner} center={total} sub={total === 1 ? 'key moment' : 'key moments'} label={`Outside: ${outer.map((o) => `${o.n} ${o.label}`).join(', ')}. Inside: ${inner.map((o) => `${o.label} ${o.n}`).join(', ')}`} />
        <span className="lg-legend">
          {KINDS.map((k) => (
            <span key={k.key}><i style={{ background: k.color }} /><b>{review.counts[k.key]}</b>{review.counts[k.key] === 1 ? k.one : k.many}</span>
          ))}
          <span className="lg-phases">
            {PHASES.map((ph) => <em key={ph.key}><i style={{ background: ph.color }} />{ph.title} {inner.find((x) => x.label === ph.title)!.n}</em>)}
          </span>
          <span className="lg-acc"><b>{review.accuracy == null ? '–' : Math.round(review.accuracy)}%</b> accuracy <small>· {review.opponent} {review.oppAccuracy == null ? '–' : Math.round(review.oppAccuracy)}%</small></span>
          {lvl && <span className="lg-lvl">{lvl.label === 'strong' ? '💪 Strong' : lvl.label === 'weak' ? '🙈 Weak' : '👍 Normal'} for your level <small>Better than {lvl.better} of 100 games of players rated {lvl.from}–{lvl.to}</small></span>}
        </span>
      </div>

      {habits.length > 0 && (
        <div className="lg-habits">
          <span className="lg-hl">Habits in this game</span>
          {habits.map((h) => (
            <button key={h.def.id} type="button" className={h.kept ? 'k' : 'x'} onClick={() => go('my-habits/' + h.def.id)} aria-label={`${h.def.title}: ${h.kept ? 'kept' : 'broken'} – open in My habits`}>
              <i aria-hidden="true">{h.kept ? '✓' : '✗'}</i>{h.def.title}
            </button>
          ))}
        </div>
      )}

      {tip ? (
        <div className="lg-tip">
          <span aria-hidden="true">💡</span>
          <span><b>{tip.title}{tip.n > 1 ? ` · ${tip.n}×` : ''}</b>{tip.rule}</span>
        </div>
      ) : (
        <div className="lg-tip"><span aria-hidden="true">🎉</span><span><b>No real mistakes</b>Well played – keep checking every move like this.</span></div>
      )}
      {review.tips.length > 1 && (
        <details className="lg-extra">
          <summary>More tips · {review.tips.length - 1}</summary>
          {review.tips.slice(1).map((t) => (
            <div key={t.title} className="lg-tip"><span aria-hidden="true">💡</span><span><b>{t.title}{t.n > 1 ? ` · ${t.n}×` : ''}</b>{t.rule}</span></div>
          ))}
        </details>
      )}
      {byLoss.length > 0 && (
        <div className="lg-km">
          <span className="lg-hl">Key moments · tap for why</span>
          {byLoss.slice(0, 3).map((m) => moment(m, m === worst))}
          {byLoss.length > 3 && (
            <details className="lg-extra">
              <summary>All {byLoss.length} key moments</summary>
              {byLoss.slice(3).map((m) => moment(m, false))}
            </details>
          )}
        </div>
      )}

      {/* choice overload (01.12.): ONE main button – the game's own mistakes, or else the first other exercise –
          the other exercises fold away under "More exercises" */}
      <div className="lg-do">
        {toPractise.length > 0 ? (
          <button type="button" className="lg-go" onClick={practise} disabled={!!waiting}>
            {waiting ? 'Getting them ready …' : toPractise.length === 1 ? '🎯 Practise this mistake' : `🎯 Practise these ${toPractise.length}`}
          </button>
        ) : extras[0] ? (
          <button type="button" className="lg-go" onClick={() => go(extras[0].to)}>🎯 {extras[0].label}</button>
        ) : null}
      </div>
      {rest.length > 0 && (
        <details className="lg-extra">
          <summary>More exercises · {rest.length}</summary>
          {rest.map((x) => (
            <button key={x.to} type="button" className="lg-more" onClick={() => go(x.to)}>{x.label} <small>· {x.sub}</small></button>
          ))}
        </details>
      )}
    </>,
  )
}
