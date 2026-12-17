import { useEffect, useMemo, useRef, useState } from 'react'
import { ConnectNote } from '../components/ConnectNote'
import { Mascot } from '../components/Mascot'
import { go } from '../hooks/useHashRoute'
import { useAnalyzer } from '../hooks/useAnalyzer'
import type { useProgress } from '../hooks/useProgress'
import type { usePuzzles } from '../hooks/usePuzzles'
import { analyzeOnly, recentRapid } from '../lib/analyzer'
import type { ChessComGame } from '../lib/chesscom'
import { COMEBACK_GAMES, COMEBACK_SIZE, RETRY_GAP, afterTask, comebackPositions, comingBack, isComeback, isDone, newRound, type ComebackRound } from '../lib/comeback'
import { getAnalyzedGameIds } from '../lib/db'
import { PuzzleView } from './PuzzleScreen'

// #/comeback – the comeback workout (Lu, 17.12.2026): one tap on the start page → your last 20 rapid games are
// checked (only the ones not checked before), then your own mistakes from them, newest game first. A position you
// miss comes back 3 tasks later until you solve it clean. The round is kept: leave and come back to the same task.

const KEY = 'hoppy-comeback'
const CLEARED = 'hoppy-comeback-cleared' // positions done clean in a comeback round (next round starts with the others)

function load(player: string): ComebackRound | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as ComebackRound | null
    return r && r.player === player ? r : null
  } catch {
    return null
  }
}
function save(r: ComebackRound | null) {
  try {
    if (r) localStorage.setItem(KEY, JSON.stringify(r))
    else localStorage.removeItem(KEY)
  } catch {
    // kept only for this visit
  }
}
function loadCleared(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(CLEARED) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}
function addCleared(ids: string[]) {
  try {
    localStorage.setItem(CLEARED, JSON.stringify([...new Set([...loadCleared(), ...ids])].slice(-500)))
  } catch {
    // only the order of the next round
  }
}

export function Comeback({ puzzles, progress, player }: { puzzles: ReturnType<typeof usePuzzles>; progress: ReturnType<typeof useProgress>; player: string }) {
  const analyzer = useAnalyzer()
  const [round, setRound] = useState<ComebackRound | null>(() => load(player))
  const [running, setRunning] = useState(false)
  const [games, setGames] = useState<ChessComGame[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [done, setDone] = useState<Set<string> | null>(null)
  const asked = useRef(false)
  const [pending, setPending] = useState<number | null>(null) // wrong moves in the task just solved (applied on Next)
  const busy = analyzer.status === 'running' || analyzer.status === 'loading'

  // 1. your last rapid games from chess.com
  useEffect(() => {
    if (!player) return
    recentRapid(player, COMEBACK_GAMES)
      .then(setGames)
      .catch(() => setFailed(true))
  }, [player, round])

  // 2. which of them are checked already (again after every game the engine finishes)
  useEffect(() => {
    if (!player) return
    getAnalyzedGameIds(player).then(setDone).catch(() => setDone(new Set()))
  }, [player, analyzer.analyzed, analyzer.status])

  const missing = games && done ? games.filter((g) => !done.has(g.uuid)) : null
  // 3. check the rest – once by itself; if the engine is busy with something else, as soon as it is free
  useEffect(() => {
    if (round || !games || !missing?.length || busy || asked.current) return
    asked.current = true
    void analyzeOnly(games)
  }, [round, games, missing?.length, busy])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cleared = useMemo(loadCleared, [round === null])
  const positions = useMemo(() => (games ? comebackPositions(puzzles.puzzles, games.map((g) => g.uuid), player, cleared) : []), [games, puzzles.puzzles, player, cleared])
  const checking = !!missing?.length && (busy || !asked.current)

  function begin() {
    const r = newRound(player, positions.map((p) => p.id))
    save(r)
    setRound(r)
    setRunning(true)
  }
  function step(next: ComebackRound) {
    save(next)
    setRound(next)
  }
  function again() {
    if (round) addCleared(round.clean)
    save(null)
    setRound(null)
    setRunning(false)
    setPending(null)
    asked.current = false
  }

  const head = (
    <div className="screen-head">
      <button type="button" className="back" onClick={() => go('')} aria-label="Back to the start page">←</button>
      <div>
        <div className="eyebrow">Your last {COMEBACK_GAMES} games</div>
        <h2>Comeback workout</h2>
      </div>
    </div>
  )

  if (!player) {
    return (
      <div className="screen">
        {head}
        <ConnectNote />
      </div>
    )
  }

  // the round is running (or finished)
  if (round) {
    const left = positions.filter((p) => !cleared.has(p.id) && !round.clean.includes(p.id)).length
    if (isDone(round)) return <ComebackDone r={round} left={left} onAgain={again} />
    const id = round.queue[round.i]
    const puzzle = puzzles.puzzles.find((p) => p.id === id)
    if (running && puzzle) {
      const after = pending === null ? null : afterTask(round, pending)
      const again = isComeback(round)
      const back = comingBack(round)
      const solvedNow = round.clean.length
      return (
        <PuzzleView
          key={`${id}/${round.i}`}
          puzzle={puzzle}
          progress={`Comeback · ${solvedNow} of ${round.size} clean${again ? ' · again!' : ''}${back ? ` · ${back} coming back` : ''}`}
          onSolved={async (m) => {
            const first = !round.queue.slice(0, round.i).includes(id)
            // spaced repetition only counts the first look at a position, not the comebacks in the same round
            const srs = first ? await puzzles.record(id, m) : puzzles.srs.get('p:' + id) ?? (await puzzles.record(id, m))
            const reward = await progress.recordPuzzle(m)
            setPending(m)
            return { srs, reward }
          }}
          onNext={() => {
            if (after) step(after)
            setPending(null)
          }}
          isLast={!!after && isDone(after)}
        />
      )
    }
    if (running) {
      // puzzles still loading after a reload – or the position is gone (data cleared): then skip it
      return (
        <div className="screen">
          {head}
          <p className="cb-note">Loading …</p>
          {puzzles.puzzles.length > 0 && <button type="button" className="primary wide" onClick={() => step({ ...round, i: round.i + 1 })}>Skip this one</button>}
        </div>
      )
    }
    return (
      <div className="screen">
        {head}
        <div className="greet">
          <Mascot mood="happy" />
          <span>Your round is waiting: {round.clean.length} of {round.size} positions done clean.</span>
        </div>
        <button type="button" className="primary wide" onClick={() => setRunning(true)}>Go on · task {round.i + 1}</button>
        <button type="button" className="wide" onClick={again}>Start a new round</button>
      </div>
    )
  }

  // before the round: checking the games, then what is in it
  const n = Math.min(COMEBACK_SIZE, positions.length)
  const checkedNow = games && done ? games.length - (missing?.length ?? 0) : 0
  return (
    <div className="screen">
      {head}
      <div className="greet">
        <Mascot mood={positions.length ? 'happy' : 'cheer'} />
        <span>
          Back to your own game: no hints, no help. You play the positions where your last games went wrong – until you find the moves yourself again.
        </span>
      </div>

      <section className="play-card cb-card">
        {failed ? (
          <p>chess.com did not answer. Check your internet and try again.</p>
        ) : !games || !done ? (
          <p>Loading your last {COMEBACK_GAMES} games from chess.com …</p>
        ) : checking ? (
          <>
            <div className="label">Hoppy checks your games</div>
            <div className="cb-bar" role="progressbar" aria-valuemin={0} aria-valuemax={games.length} aria-valuenow={checkedNow}>
              <i style={{ width: `${(100 * checkedNow) / Math.max(games.length, 1)}%` }} />
            </div>
            <p>
              {checkedNow} of {games.length} games checked
              {analyzer.current ? ` · now vs ${analyzer.current.opponent}` : ''}
            </p>
          </>
        ) : (
          <>
            <div className="label">This workout</div>
            <div className="cb-stats">
              <span><b>{games.length}</b> games</span>
              <span><b>{positions.length}</b> mistakes</span>
              <span><b>{n}</b> in this round</span>
            </div>
            <p>Newest game first. Miss one and it comes back {RETRY_GAP} tasks later – until you get it right.</p>
          </>
        )}
      </section>

      {failed ? (
        <button type="button" className="primary wide" onClick={() => { setFailed(false); setRound(null); setGames(null); recentRapid(player, COMEBACK_GAMES).then(setGames).catch(() => setFailed(true)) }}>Try again</button>
      ) : missing && !missing.length && !positions.length ? (
        <>
          <p className="cb-note">No mistake over 2 pawns in your last {COMEBACK_GAMES} games. Strong!</p>
          <button type="button" className="primary wide" onClick={() => go('today')}>Today's practice instead</button>
        </>
      ) : (
        <button type="button" className="primary wide" disabled={!positions.length} onClick={begin}>
          {checking ? (positions.length ? `Start now · ${n} found so far` : 'Checking …') : `Start · ${n} positions`}
        </button>
      )}
      {missing && missing.length > 0 && !busy && asked.current && (
        <button type="button" className="wide" onClick={() => { asked.current = true; void analyzeOnly(games!) }}>Check the other {missing.length} games</button>
      )}
    </div>
  )
}

function ComebackDone({ r, left, onAgain }: { r: ComebackRound; left: number; onAgain: () => void }) {
  const open = r.size - r.clean.length
  return (
    <div className="screen">
      <div className="done">
        <Mascot mood="cheer" />
        <div className="done-title">Comeback workout done!</div>
        <p>
          {r.firstTry} of {r.size} right on the first try.{' '}
          {r.clean.length > r.firstTry ? `${r.clean.length - r.firstTry} more after a second look. ` : ''}
          {open ? `${open} still not clean – ${open === 1 ? 'it comes' : 'they come'} back in your daily mistakes.` : 'Every position clean.'}
        </p>
        <div className="done-actions">
          <button type="button" onClick={() => go('')}>Start page</button>
          {left > 0 ? (
            <button type="button" className="primary" onClick={onAgain}>Next round · {Math.min(left, COMEBACK_SIZE)} more</button>
          ) : (
            <button type="button" className="primary" onClick={() => go('play')}>Play Hoppy now</button>
          )}
        </div>
      </div>
    </div>
  )
}
