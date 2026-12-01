import { useMemo, useState } from 'react'
import { DuoBar } from '../components/DuoBar'
import { Mascot } from '../components/Mascot'
import { go } from '../hooks/useHashRoute'
import { useAnalyzer } from '../hooks/useAnalyzer'
import { useGames } from '../hooks/useGames'
import { analyzeOnly, recentRapid } from '../lib/analyzer'
import type { Puzzle } from '../lib/db'
import { WINDOW, habitResults, type HabitId, type HabitResult, type Step } from '../lib/habits'
import { dayNumber, loadResults } from '../lib/threatcheck'
import { mineOf } from '../lib/trainingToday'
import { openFrom } from '../lib/returnTo'
import type { Category } from '../lib/weakness'
import { ConnectNote } from '../components/ConnectNote'

// #/my-habits – the one door to what to work on (prototype first, Lu 01.12.2026: "wie würde das aussehen, bau mir einen Prototypen"). One card per habit,
// measured game by game in your last 20 rapid games (lib/habits.ts). Good habits: kept in 70 % of the games – a
// streak and a reward (shown, not paid out yet). The others: the rule and ONE training path – see it → stop it →
// use it – that leads into the exercises the app already has. Nothing else in the app is changed by this page.

const DONE_KEY = 'hoppy-habit-steps'
function doneToday(): string[] {
  try {
    const d = JSON.parse(localStorage.getItem(DONE_KEY) ?? '{}') as { day?: number; to?: string[] }
    return d.day === dayNumber() ? d.to ?? [] : []
  } catch {
    return []
  }
}
function markDone(to: string) {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify({ day: dayNumber(), to: [...new Set([...doneToday(), to])] }))
  } catch {
    // only a tick
  }
}

export function MyHabits({ player, puzzles, focus }: { player: string; puzzles: Puzzle[]; focus?: string }) {
  const analyzer = useAnalyzer()
  const { G, failed } = useGames(player, puzzles, analyzer.analyzed)
  const results = useMemo(() => (G ? habitResults(G) : []), [G])
  const recent = G ? G.slice(-WINDOW) : []
  const checked = recent.filter((g) => g.analysed).length
  const rate = (r: HabitResult) => r.kept / r.of
  // "Clean games" is the result of all the others, not one habit you can train – it is the goal on top
  const clean = results.find((r) => r.def.id === 'clean')
  const habits = results.filter((r) => r.def.id !== 'clean')
  const work = habits.filter((r) => !r.good).sort((a, b) => rate(a) - rate(b))
  const good = habits.filter((r) => r.good).sort((a, b) => rate(b) - rate(a))
  const [open, setOpen] = useState<HabitId | null | undefined>(focus ? (focus as HabitId) : undefined) // #/my-habits/<id> opens that habit
  const shown = open === undefined ? work[0]?.def.id ?? null : open // the habit that costs the most is open at first
  const running = analyzer.status === 'running' || analyzer.status === 'loading'
  const mine = useMemo(() => mineOf(puzzles, player), [puzzles, player])
  const [done, setDone] = useState(doneToday)
  const dailyDone = !!loadResults()[dayNumber()]

  // how many positions a step has (an empty training is no training)
  function count(s: Step): number | null {
    const m = /^(puzzles|threats)\/(.+)$/.exec(s.to)
    return m ? mine.filter((p) => p.category === (m[2] as Category)).length : null
  }
  function start(s: Step) {
    markDone(s.to)
    setDone(doneToday())
    go(s.to)
  }
  async function checkGames() {
    const g = await recentRapid(player, WINDOW)
    if (g.length) analyzeOnly(g)
  }

  const card = (r: HabitResult) => {
    const isOpen = shown === r.def.id
    const broken = r.of - r.kept
    return (
      <div key={r.def.id} className={`hb-card ${r.good ? 'good' : 'work'}`}>
        <button type="button" className="hb-head" onClick={() => setOpen(isOpen ? null : r.def.id)} aria-expanded={isOpen}>
          <span className="hb-ic" aria-hidden="true">{r.def.icon}</span>
          <span className="hb-tx">
            <b>{r.def.title}</b>
            <small>{r.good ? `Kept in ${r.kept} of ${r.of} games` : `${r.def.broken}: ${broken} of ${r.of} games`}</small>
          </span>
          {r.trend && <span className={`hb-trend ${r.trend}`}>{r.trend === 'up' ? '↗ better' : r.trend === 'down' ? '↘ worse' : '→ same'}</span>}
        </button>
        <div className="hb-dots" role="img" aria-label={`Last ${r.last.length} games: ${r.last.filter(Boolean).length} kept`}>
          {r.last.map((k, i) => <i key={i} className={k ? 'k' : 'x'} />)}
          <em>newest ›</em>
        </div>
        {r.good && (
          <div className="hb-reward">
            <span>🔥 <b>{r.streak}</b> in a row</span>
            <span>🌰 for every 3 in a row <small>· prototype, not paid out yet</small></span>
          </div>
        )}
        {isOpen && (
          <div className="hb-open">
            <p className="hb-rule">{r.def.rule}</p>
            {r.before && <p className="hb-before">The 20 games before: {r.good ? `kept in ${r.before.kept} of ${r.before.of}` : `${r.before.of - r.before.kept} of ${r.before.of}`}</p>}
            {!r.good && r.def.steps.length > 0 && (
              <ol className="hb-steps">
                {r.def.steps.map((s, i) => {
                  const n = count(s)
                  const empty = n === 0
                  const ok = s.to === 'threat-check' ? dailyDone : done.includes(s.to)
                  return (
                    <li key={s.to}>
                      <button type="button" className={ok ? 'ok' : ''} disabled={empty} onClick={() => start(s)}>
                        <span className="hb-n">{ok ? '✓' : i + 1}</span>
                        <span className="hb-st"><b>{s.title}</b><small>{empty ? 'No positions of this kind yet' : s.sub}{n ? ` · ${n}` : ''}</small></span>
                        <span aria-hidden="true">›</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            )}
            {!r.good && !r.def.steps.length && <p className="hb-before">No exercise for this one – the dots show after your next games whether it gets better.</p>}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="pn pn-page">
      <div className="pn-screen">
        <header className="pn-head">
          <button type="button" className="pn-back" onClick={() => go('analyses')} aria-label="Back to your analyses">←</button>
          <h1>My habits</h1>
        </header>
        <div className="pn-scroll">
          {!player && <ConnectNote />}
          {player && !G && <p className="pv-note">{failed ? 'chess.com did not answer. Try again later.' : 'Loading your games from chess.com …'}</p>}
          {G && (
            <div className="hb-hello">
              <Mascot mood={work.length > good.length ? 'happy' : 'cheer'} />
              <p>
                From your last {recent.length} rapid games: <b>{good.length} good {good.length === 1 ? 'habit' : 'habits'}</b>
                {work.length ? <> and <b>{work.length} that cost you points</b></> : null}.
              </p>
            </div>
          )}
          {clean && (
            <div className="hb-goal">
              <span aria-hidden="true">✨</span>
              <span><b>{clean.kept} of {clean.of} games without a big mistake</b><small>The goal: fix the habits below, and this number goes up.{clean.before ? ` The 20 games before: ${clean.before.kept}.` : ''}</small></span>
            </div>
          )}
          {G && checked < recent.length && (
            <div className="hb-check">
              <b>Hoppy has checked {checked} of these {recent.length} games</b>
              <small>The mistake habits only count checked games{checked < 8 ? ' – they need at least 8' : ''}.</small>
              {running ? (
                <i><em style={{ width: `${(100 * analyzer.analyzed) / Math.max(analyzer.total, 1)}%` }} /></i>
              ) : (
                <button type="button" onClick={() => void checkGames()}>Check them now</button>
              )}
            </div>
          )}

          {work.length > 0 && (
            <section className="hb-sec">
              <h2>👎 Work on</h2>
              {work.map(card)}
            </section>
          )}
          {good.length > 0 && (
            <section className="hb-sec">
              <h2>👍 Good habits</h2>
              {good.map(card)}
            </section>
          )}
          {G && !results.length && <p className="pv-note">Not enough games yet – a habit needs at least 8 games.</p>}
          {/* Stufe 1 (Lu, 01.12.): the pages from before stay as they are, here is their one door */}
          <section className="hb-sec">
            <h2>🔎 More details</h2>
            <div className="hb-more">
              {[
                { to: 'weaknesses', icon: '🧩', title: 'All mistake kinds', sub: 'Every kind with its rule, the phases, the slower mistakes' },
                { to: 'check', icon: '🔍', title: 'Opening report', sub: 'Where you leave your book · your chess today' },
                { to: 'accuracy', icon: '📊', title: 'How Hoppy counts', sub: 'Three ways to score a game, side by side' },
              ].map((x) => (
                <button key={x.to} type="button" onClick={() => { openFrom('my-habits', x.to); go(x.to) }}>
                  <span aria-hidden="true">{x.icon}</span>
                  <span><b>{x.title}</b><small>{x.sub}</small></span>
                  <span aria-hidden="true">›</span>
                </button>
              ))}
            </div>
          </section>
          <p className="hb-foot">Each dot is one game, the newest on the right: green = kept, red = broken. Only finished rapid games from chess.com count.</p>
        </div>
      </div>
      <DuoBar active="progress" />
    </div>
  )
}
