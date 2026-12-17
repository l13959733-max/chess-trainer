import { useMemo, useState } from 'react'
import { LastGameCard } from '../components/LastGameCard'
import { chapters } from '../lib/chapters'
import { isDue } from '../lib/srs'
import { go } from '../hooks/useHashRoute'
import type { useProgress } from '../hooks/useProgress'
import type { usePuzzles } from '../hooks/usePuzzles'
import type { useRepertoire } from '../hooks/useRepertoire'
import { loadKing } from '../lib/king'
import { getName } from '../lib/profile'
import { dailyBoard } from '../lib/dailyBoard'
import { othersDays, othersOnline, useLive } from '../lib/live'
import { dateKey } from '../lib/progress'
import { togetherStreak } from '../lib/together'
import { dayNumber, loadResults } from '../lib/threatcheck'

// The start page (Lu, 12.11.: Pinterest model in our book look, "alles auf eine Handy-Seite"): the journey as the hero,
// then four cards (quote, journey, daily, Square Rush), a training strip and the bottom bar with Hoppy in the middle.
// 13.11. (prototype "Hoppy Mix"): a big Hoppy who says where he is, "Practice now" straight into the city's lesson,
// and Hoppy's diary instead of the quote once there is a first entry.
// One phone screen, no scrolling (since 30.11. it may scroll: the big card on top is your last game). The painted map lives at #/journey.
// 15.11. (Lu: "diese Aufteilung beibehalten"): the cards stay; Journey opens #/progress (charts), Daily #/today,
// the diary #/diary.

function rushBest(): number {
  try {
    return JSON.parse(localStorage.getItem('hoppy-rush-best') ?? '0') || 0
  } catch {
    return 0
  }
}

export function HomeHub({ rep, progress, puzzles, player, onPuzzlesAdded }: { rep: ReturnType<typeof useRepertoire>; progress: ReturnType<typeof useProgress>; puzzles: ReturnType<typeof usePuzzles>; player: string; onPuzzlesAdded: () => void }) {
  const [king] = useState(loadKing)
  const [now] = useState(() => Date.now())
  const [best] = useState(rushBest)
  const name = getName() ?? 'Traveller'
  const day = dayNumber()
  const daily = useMemo(() => dailyBoard(day), [day])
  const result = loadResults()[day]
  const hour = new Date(now).getHours()
  const hello = hour < 12 ? 'Good morning,' : hour < 18 ? 'Good afternoon,' : 'Good evening,'

  // Lu, 01.12. (Entwurf, "die Navbar entfernen"): White and Black as cards on the start page – how many lines of that
  // colour you know and how many are due today
  const side = (sd: 'w' | 'b') => {
    const ls = chapters(rep.lines).filter((c) => c.side === sd).flatMap((c) => c.lines)
    return { total: ls.length, learned: ls.filter((l) => rep.srs.get(l.id)).length, due: ls.filter((l) => isDue(rep.srs.get(l.id), now)).length }
  }
  const W = side('w')
  const B = side('b')
  // Together on the start page (Lu, 28.11.: "zusammen spielen und lernen mehr in den Vordergrund")
  const live = useLive()
  const today = dateKey(new Date(now))
  const myDates = [...progress.days.values()].filter((d) => d.lines + d.puzzles + (d.games ?? 0) + d.xp > 0).map((d) => d.date)
  const friend = (() => {
    const online = othersOnline(live)
    const days = othersDays(live)
    const f = days[0] ?? (online[0] ? { owner: online[0].owner, name: online[0].name, dates: [] as string[] } : undefined)
    if (!f) return null
    return { name: f.name, online: online.some((o) => o.owner === f.owner), today: f.dates.includes(today), streak: togetherStreak(myDates, f.dates, today), more: Math.max(days.length, online.length) - 1 }
  })()
  return (
    <div className="hub">
      <header className="hub-top">
        <div className="hub-hi">
          <small>{hello}</small>
          <b>{name}</b>
        </div>
        <div className="hub-chips">
          <button type="button" className="hub-avatar" onClick={() => go('profile')} aria-label="Profile, settings and story">{name.slice(0, 1).toUpperCase()}</button>
          <span className="hub-chip" title="Days in a row">🔥 {progress.streak}</span>
          <span className="hub-chip" title="Chestnuts">🌰 {king.coins}</span>
        </div>
      </header>

      {/* UX check 01.12. (Entwurf): ONE clear first step, like Duolingo's Start – today's short session (#/today) */}
      <button type="button" className="primary wide hub-start" onClick={() => go('today')}>Start today's practice</button>

      {/* Lu, 17.12.2026: "ein intensives Workout direkt zum Anklicken auf der Startseite" – after a phase of playing with
          help, back into your own game: the mistakes from your last 20 games, until you solve them yourself */}
      <button type="button" className="hub-together hub-comeback" onClick={() => go('comeback')}>
        <span className="hub-tg-ic" aria-hidden="true">💪</span>
        <span className="hub-tg-tx"><b>Comeback workout</b><small>Your mistakes from your last 20 games</small></span>
        <i>GO</i>
      </button>

      {/* Lu, 30.11.: the big card on top is no longer the world map (that lives in 🧭 Story) – it is the analysis of
          your last chess.com game: rings, tips, the biggest moment and exercises made from it */}
      <LastGameCard player={player} puzzles={puzzles.puzzles} onPuzzlesAdded={onPuzzlesAdded} />

      <button type="button" className="hub-together" onClick={() => go('together')}>
        <span className="hub-tg-ic" aria-hidden="true">👫</span>
        {friend ? (
          <span className="hub-tg-tx"><b>{friend.name}{friend.more > 0 ? ` +${friend.more}` : ''} {friend.online ? '· online' : ''}</b><small>{friend.today ? `${friend.name} practised today` : `${friend.name} has not practised yet today`} · 🔥 {friend.streak} together</small></span>
        ) : (
          <span className="hub-tg-tx"><b>Learn with a friend</b><small>A streak together, challenges, live games</small></span>
        )}
        <i>{friend ? 'OPEN' : 'INVITE'}</i>
      </button>

      <div className="hub-bento">
        {/* Lu, 01.12. (Entwurf): the bar at the bottom is gone – White and Black are cards here. "Your analyses" and
            "Journey" were doubles of the big card (its Progress side). */}
        <button type="button" className="hub-card hub-side w" onClick={() => go('white')} aria-label={`White: ${W.learned} of ${W.total} lines learned, ${W.due} due`}>
          <h3>♔ White</h3>
          <span className="hub-big">{W.learned}<small> / {W.total} lines</small></span>
          <span className="hub-sd-bar"><i style={{ width: `${(100 * W.learned) / Math.max(W.total, 1)}%` }} /></span>
          <span className="hub-pill">{W.due ? `${W.due} due →` : 'Open →'}</span>
        </button>
        <button type="button" className="hub-card hub-side b" onClick={() => go('black')} aria-label={`Black: ${B.learned} of ${B.total} lines learned, ${B.due} due`}>
          <h3>♚ Black</h3>
          <span className="hub-big">{B.learned}<small> / {B.total} lines</small></span>
          <span className="hub-sd-bar"><i style={{ width: `${(100 * B.learned) / Math.max(B.total, 1)}%` }} /></span>
          <span className="hub-pill">{B.due ? `${B.due} due →` : 'Open →'}</span>
        </button>
        <button type="button" className="hub-card hub-daily" onClick={() => go('threat-check')} aria-label="Daily puzzle">
          {/* UX check 01.12.: "Solve" now opens the puzzle itself (today's session has its own button on top);
              no "Day 23" – a new player read it as 22 missed days */}
          <h3>🎯 Daily puzzle</h3>
          <span className="hub-dbody">
            <span className="hub-mini" aria-hidden="true">
              {daily.cells.map((c) => <i key={c.key} className={`${c.dark ? 'd' : 'l'}${c.glyph ? (c.white ? ' w' : ' b') : ''}`}>{c.glyph}</i>)}
            </span>
            <span className="hub-dtxt">
              {result ? (
                <>
                  <span className="hub-h4">{result.ok ? 'Solved today ✓' : 'Missed today'}</span>
                  <span className="hub-pill">Share →</span>
                </>
              ) : (
                <>
                  <span className="hub-h4">What does {daily.them} threaten?</span>
                  <span className="hub-pill">Solve →</span>
                </>
              )}
            </span>
          </span>
        </button>
        <button type="button" className="hub-card hub-rush" onClick={() => go('rush')} aria-label="Square Rush">
          <svg className="hub-conf" viewBox="0 0 70 70" aria-hidden="true"><rect x="40" y="12" width="7" height="7" fill="#f5b82e" transform="rotate(20 43 15)" /><circle cx="58" cy="30" r="4" fill="#8a5cf6" /><rect x="24" y="30" width="6" height="6" fill="#ffc531" transform="rotate(-15 27 33)" /><circle cx="50" cy="52" r="3" fill="#ff4b4b" /><circle cx="30" cy="12" r="3" fill="#4fc3f7" /></svg>
          <h3>💥 Square Rush</h3>
          <span className="hub-rt">Knight to <span>f3</span></span>
          <span className="hub-best">{best ? `Best ${best}` : 'Learn the squares'} · 60 s</span>
          <span className="hub-go">Play</span>
        </button>
      </div>

      {/* 25.11.: the strip Training · Lines · Mistakes · Bot was a double of the Training tab in the bar below */}

      {/* Lu, 01.12. (Entwurf): no bar at the bottom on the start page */}
    </div>
  )
}
