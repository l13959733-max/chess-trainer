import { useEffect, useMemo, useState } from 'react'
import { BottomBar } from '../components/BottomBar'
import { LastGameCard } from '../components/LastGameCard'
import { go } from '../hooks/useHashRoute'
import type { useProgress } from '../hooks/useProgress'
import type { usePuzzles } from '../hooks/usePuzzles'
import type { useRepertoire } from '../hooks/useRepertoire'
import { fetchRapidRating } from '../lib/chesscom'
import { STATIONS, loadKing } from '../lib/king'
import { getName } from '../lib/profile'
import { dailyBoard } from '../lib/dailyBoard'
import { mineOf } from '../lib/trainingToday'
import { othersDays, othersOnline, useLive } from '../lib/live'
import { dateKey } from '../lib/progress'
import { togetherStreak } from '../lib/together'
import { CATEGORY, type Category } from '../lib/weakness'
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

export function HomeHub({ progress, puzzles, player, onPuzzlesAdded }: { rep: ReturnType<typeof useRepertoire>; progress: ReturnType<typeof useProgress>; puzzles: ReturnType<typeof usePuzzles>; player: string; onPuzzlesAdded: () => void }) {
  const [king] = useState(loadKing)
  const [now] = useState(() => Date.now())
  const [rating, setRating] = useState<number | null>(null)
  const [best] = useState(rushBest)
  const name = getName() ?? 'Traveller'
  const bosses = STATIONS.filter((s) => !s.finale).length
  const beaten = king.beaten.filter((id) => STATIONS.some((s) => s.id === id && !s.finale)).length
  const day = dayNumber()
  const daily = useMemo(() => dailyBoard(day), [day])
  const result = loadResults()[day]
  const hour = new Date(now).getHours()
  const hello = hour < 12 ? 'Good morning,' : hour < 18 ? 'Good afternoon,' : 'Good evening,'

  useEffect(() => {
    let gone = false
    fetchRapidRating(player)
      .then((r) => !gone && setRating(r))
      .catch(() => {})
    return () => {
      gone = true
    }
  }, [player])

  const ring = 163.4 * (1 - beaten / Math.max(bosses, 1))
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
  // your biggest weakness: the kind of mistake that is most common in your own games
  const weakest = useMemo(() => {
    const m = new Map<Category, number>()
    // the catch-all "other" says nothing – the most common concrete kind
    for (const p of mineOf(puzzles.puzzles, player)) if (p.category && p.category !== 'other') m.set(p.category, (m.get(p.category) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0]
  }, [puzzles.puzzles, player])
  return (
    <div className="hub">
      <header className="hub-top">
        <div className="hub-hi">
          <small>{hello}</small>
          <b>{name}</b>
        </div>
        <div className="hub-chips">
          <span className="hub-chip" title="Days in a row">🔥 {progress.streak}</span>
          <span className="hub-chip" title="Chestnuts">🌰 {king.coins}</span>
        </div>
      </header>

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
        {/* Lu, 28.11.: the analyses to the front – this card (was the quote / Hoppy's diary, the diary lives in Story)
            shows your biggest weakness and opens #/analyses */}
        <button type="button" className="hub-card hub-quote hub-analyses" onClick={() => go('analyses')} aria-label="Open your analyses">
          <h3>🔎 Your analyses</h3>
          {weakest ? (
            <>
              <span className="hub-an-k">Biggest weakness</span>
              <b className="hub-an-b">{CATEGORY[weakest[0]].title}</b>
              <small>{weakest[1]}× in your games</small>
            </>
          ) : (
            <b className="hub-an-b">Your last game, weak spots, your games</b>
          )}
          <span className="hub-pill">Open →</span>
        </button>
        <button type="button" className="hub-card hub-prog" onClick={() => go('progress')} aria-label={`Journey: ${beaten} of ${bosses} cities – your progress`}>
          <h3>Journey</h3>
          <svg className="hub-ringsvg" viewBox="0 0 64 64" width="46" height="46" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="#e6e3ef" strokeWidth="8" /><circle cx="32" cy="32" r="26" fill="none" stroke="#ffc531" strokeWidth="8" strokeLinecap="round" strokeDasharray="163.4" strokeDashoffset={ring} /></svg>
          <span className="hub-big">{beaten}<small> / {bosses}</small></span>
          <span className="hub-stats">
            <span><b>{rating ?? '–'}</b>Rapid</span>
            <span><b>{progress.level.level}</b>Level</span>
          </span>
        </button>
        <button type="button" className="hub-card hub-daily" onClick={() => go('today')} aria-label={`Daily, day ${day}`}>
          <h3>🎯 Daily · Day {day}</h3>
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

      <BottomBar active="home" />
    </div>
  )
}
