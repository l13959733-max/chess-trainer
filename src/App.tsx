import { Suspense, lazy, useEffect, useState } from 'react'
// The book look and the lessons are needed from the start page on: load them with the app, not with a lazy page
// (13.11.: after the pages became lazy, the start page lost its look until a game page was opened)
import './king.css'
import './lesson.css'
import { go, useHashRoute } from './hooks/useHashRoute'
import { useAchievements } from './hooks/useAchievements'
import { useAnalyzer } from './hooks/useAnalyzer'
import { useProgress } from './hooks/useProgress'
import { usePuzzles } from './hooks/usePuzzles'
import { useRepertoire } from './hooks/useRepertoire'
import { getPlayer, keepOldPlayer } from './lib/chesscom'
import { getName } from './lib/profile'
import type { Puzzle } from './lib/db'
import { isDbBlocked } from './lib/db'
import { dailyQueue } from './lib/daily'
import { publishDays, startLive } from './lib/live'
import { isDue } from './lib/srs'
import { isUnlocked, stop as stopVoice, unlockAudio } from './lib/voice'
import { InstallBanner } from './components/InstallBanner'
import { Mascot } from './components/Mascot'
import { Drill } from './screens/Drill'
import { Home } from './screens/Home'
import { backFromLine, rememberLine, rememberOrigin, stationOrigin } from './lib/returnTo'
// once its code is there (preloaded a moment after the start), the map page is shown without React's loading pause
let RealMapReady: React.ComponentType | null = null
const loadRealMap = () =>
  import('./screens/RealMap').then((m) => {
    RealMapReady = m.default
    return m
  })
const RealMap = lazy(loadRealMap)
const ThreatCheck = lazy(() => import('./screens/ThreatCheck').then((m) => ({ default: m.ThreatCheck })))
// the game (cities, bosses, intro) is one big file: it loads when you go into the journey, not for the start page
const Encounter = lazy(() => import('./screens/King').then((m) => ({ default: m.Encounter })))
const Habits = lazy(() => import('./screens/King').then((m) => ({ default: m.Habits })))
const KingFastTravel = lazy(() => import('./screens/King').then((m) => ({ default: m.KingFastTravel })))
const KingHome = lazy(() => import('./screens/King').then((m) => ({ default: m.KingHome })))
const KingStation = lazy(() => import('./screens/King').then((m) => ({ default: m.KingStation })))
const WarmUp = lazy(() => import('./screens/King').then((m) => ({ default: m.WarmUp })))
// Speed (Lu, 13.11.): pages that are not on the way from the start load when they are opened (the phone keeps them after the first time)
const ChessCheck = lazy(() => import('./screens/Check').then((m) => ({ default: m.ChessCheck })))
const Portal = lazy(() => import('./screens/Portal').then((m) => ({ default: m.Portal })))
const Afterwards = lazy(() => import('./screens/Afterwards').then((m) => ({ default: m.Afterwards })))
const ArmouryScreen = lazy(() => import('./screens/Armoury').then((m) => ({ default: m.ArmouryScreen })))
const QuestBook = lazy(() => import('./screens/QuestBook').then((m) => ({ default: m.QuestBook })))
const Mirror = lazy(() => import('./screens/Mirror').then((m) => ({ default: m.Mirror })))
const Atlas = lazy(() => import('./screens/Atlas').then((m) => ({ default: m.Atlas })))
const SquareRush = lazy(() => import('./screens/SquareRush').then((m) => ({ default: m.SquareRush })))
const KingStamps = lazy(() => import('./screens/KingStamps').then((m) => ({ default: m.KingStamps })))
const OpeningMap = lazy(() => import('./screens/OpeningMap').then((m) => ({ default: m.OpeningMap })))
const Import = lazy(() => import('./screens/Import').then((m) => ({ default: m.Import })))
const Settings = lazy(() => import('./screens/Settings').then((m) => ({ default: m.Settings })))
const Trophies = lazy(() => import('./screens/Trophies').then((m) => ({ default: m.Trophies })))
const Accuracy = lazy(() => import('./screens/Accuracy').then((m) => ({ default: m.Accuracy })))
const Watch = lazy(() => import('./screens/Watch').then((m) => ({ default: m.Watch })))
const Weaknesses = lazy(() => import('./screens/Weaknesses').then((m) => ({ default: m.Weaknesses })))
const PuzzleRush = lazy(() => import('./screens/PuzzleRush').then((m) => ({ default: m.PuzzleRush })))
const OpeningRush = lazy(() => import('./screens/OpeningRush').then((m) => ({ default: m.OpeningRush })))
const OpeningRushHome = lazy(() => import('./screens/OpeningRush').then((m) => ({ default: m.OpeningRushHome })))
const BlackCourse = lazy(() => import('./screens/BlackCourse').then((m) => ({ default: m.BlackCourse })))
const BlackSystemScreen = lazy(() => import('./screens/BlackSystem').then((m) => ({ default: m.BlackSystemScreen })))
const Workout = lazy(() => import('./screens/Workout').then((m) => ({ default: m.Workout })))
const Comeback = lazy(() => import('./screens/Comeback').then((m) => ({ default: m.Comeback })))
const WheelTest = lazy(() => import('./screens/WheelTest').then((m) => ({ default: m.WheelTest })))
const SectionPage = lazy(() => import('./screens/Sections').then((m) => ({ default: m.SectionPage })))
const OpeningPath = lazy(() => import('./screens/OpeningPath').then((m) => ({ default: m.OpeningPath })))
const MyHabits = lazy(() => import('./screens/MyHabits').then((m) => ({ default: m.MyHabits })))
const GameReview = lazy(() => import('./screens/GameReview').then((m) => ({ default: m.GameReview })))
const Together = lazy(() => import('./screens/Together').then((m) => ({ default: m.Together })))
const Challenge = lazy(() => import('./screens/Challenge').then((m) => ({ default: m.Challenge })))
const Diary = lazy(() => import('./screens/Diary').then((m) => ({ default: m.Diary })))
const Attacks = lazy(() => import('./screens/Attacks').then((m) => ({ default: m.Attacks })))
import { Connect, MistakeOne, Training, YourGames } from './screens/Training'
import { backToTraining, forgetBackToTraining } from './lib/trainingToday'
import { report } from './lib/trainingPath'
import { HomeHub } from './screens/HomeHub'
import { loadKing } from './lib/king'
import { Learn } from './screens/Learn'
import { Play } from './screens/Play'
import { PuzzleView } from './screens/PuzzleScreen'
import { MuteButton } from './components/MuteButton'
import { ThreatView } from './screens/Threat'
import { Welcome } from './screens/Welcome'
import type { Category } from './lib/weakness'
import { CATEGORY, otherKindOf, phaseOf } from './lib/weakness'
import './App.css'
// THE one design (Lu, 25.11.2026): loaded last, maps every older look onto one Duolingo-style system
import './brand.css'

// phones set up before 01.12. keep Lu's chess.com account (before the first getPlayer)
keepOldPlayer(!!getName())

function App() {
  const rep = useRepertoire()
  const progress = useProgress()
  const analyzer = useAnalyzer()
  const [player, setPlayerState] = useState(getPlayer)
  const [named, setNamed] = useState(() => !!getName())
  // Bumped when a game against Hoppy-Bot added puzzles
  const [botFound, setBotFound] = useState(0)
  const puzzles = usePuzzles(analyzer.analyzed + botFound, player)
  const [page, id, arg] = useHashRoute()
  const trophies = useAchievements(rep, progress, puzzles, player, page ?? '')

  // Reading stops when the screen changes; the first tap unlocks audio for automatic reading (iOS)
  useEffect(() => stopVoice, [page, id, arg])
  // Back on the overview, the last line stays in view
  useEffect(() => {
    if ((page === 'learn' || page === 'drill') && id) rememberLine(id)
    else if (page === 'play' && id === 'line' && arg) rememberLine(arg)
    else if (page) rememberLine(null)
    if (page === 'path') rememberOrigin('path')
    else if (page === 'atlas') rememberOrigin('atlas')
    else if (page === 'black-course') rememberOrigin('black-course')
    else if (page === 'opening' && id) rememberOrigin('opening/' + id) // back from a line → the opening's path (27.11.)
    else if (page === 'king' && id && !arg) rememberOrigin('king/' + id)
  }, [page, id, arg])
  // The start page is the world map; back from a line you land where you opened it
  // after a level from Training's path, the level's "home" button leads back to Training
  const redirect = !page ? backFromLine() ?? backToTraining() : null
  useEffect(() => {
    if (redirect === 'tent') forgetBackToTraining()
    if (redirect) go(redirect)
  }, [redirect])
  useEffect(() => {
    // iOS: only the end of a tap counts, so listen to those and keep trying until sound is allowed
    const events = ['touchend', 'pointerup', 'click', 'keydown'] as const
    const tryUnlock = () => {
      unlockAudio()
      if (isUnlocked()) events.forEach((e) => window.removeEventListener(e, tryUnlock))
    }
    events.forEach((e) => window.addEventListener(e, tryUnlock))
    return () => events.forEach((e) => window.removeEventListener(e, tryUnlock))
  }, [])
  useEffect(() => void startLive(), [])
  // the days I practised go to my friends' group (a streak together, #/together – 28.11.)
  useEffect(() => {
    publishDays([...progress.days.values()].filter((d) => d.lines + d.puzzles + (d.games ?? 0) + d.xp > 0).map((d) => d.date))
  }, [progress.days])
  // the real world map is ready before you tap it (Lu, 14.11.: "oben aufs Abenteuer – die Map sofort da"):
  // a moment after the start its code loads and the map is built hidden, with style, tiles and coins
  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadRealMap().catch(() => {})
      void import('./lib/realMap').then((m) => m.prewarm()).catch(() => {})
    }, 1500)
    return () => window.clearTimeout(t)
  }, [])
  // Pages that were doubles (Lu, 25.11.2026: "was doppelt ist, nur einmal") – old links and bookmarks land on the one
  // page that has it all now: the old Training Camp → Daily (Lu, 25.11.: Daily is the training home), the old
  // painted map → the painted map, the second name of the real map → the real map.
  const alias = page ? MERGED[page] : undefined
  useEffect(() => {
    if (alias) window.location.replace('#/' + alias)
  }, [alias])
  const line = id ? rep.lines.find((l) => l.id === id) : undefined

  let body: React.ReactNode
  if (!rep.ready) body = <Loading />
  else if (alias) body = null
  // a friend's challenge opens without a name or an account (Lu, 28.11.: "Freunde schicken es einander")
  else if (page === 'challenge') body = <Challenge payload={id} named={named} />
  else if (!named) body = <Welcome player={player} hasPlayer={hasStoredPlayer()} onDone={(p) => { setPlayerState(p); setNamed(true) }} />
  else if (page === 'learn' && line) body = <Learn line={line} onComplete={progress.recordLearn} />
  else if (page === 'drill' && line)
    body = (
      <Drill
        key={line.id}
        line={line}
        onDone={async (m, clean) => ({ srs: await rep.recordDrill(line.id, m, clean), reward: await progress.recordDrill(m) })}
        after={(restart) => (
          <>
            <button type="button" onClick={restart}>Again</button>
            <button type="button" onClick={() => go('play/line/' + line.id)}>Play on</button>
            {stationOrigin() ? (
              <button type="button" className="primary" onClick={() => go(stationOrigin()!)}>Back to the city</button>
            ) : (
              <button type="button" className="primary" onClick={() => go('')}>Overview</button>
            )}
          </>
        )}
      />
    )
  else if (page === 'review') body = <Review rep={rep} progress={progress} />
  else if (page === 'import') body = <Import rep={rep} />
  else if (page === 'settings') body = <Settings lines={rep.lines} player={player} onPlayer={setPlayerState} />
  else if (page === 'voice') body = <Settings lines={rep.lines} player={player} onPlayer={setPlayerState} incoming={id ? decodeURIComponent(id) : undefined} />
  else if (page === 'player') body = <Settings lines={rep.lines} player={player} onPlayer={setPlayerState} incomingPlayer={id ? decodeURIComponent(id) : undefined} />
  else if (page === 'play') {
    const playLine = id === 'line' ? rep.lines.find((l) => l.id === arg) : undefined
    const playPuzzle = id === 'puzzle' ? puzzles.puzzles.find((p) => p.id === decodeURIComponent(arg ?? '')) : undefined
    const mode = playLine ? { kind: 'line' as const, line: playLine } : playPuzzle ? { kind: 'puzzle' as const, puzzle: playPuzzle } : { kind: 'new' as const }
    // a winning position from the treasure chest: a win is three stars on today's path
    const onGame = (score: number) => {
      if (mode.kind === 'puzzle') report('treasure', score === 1 ? 3 : score === 0.5 ? 2 : 1)
      return progress.recordGame(score)
    }
    body = <Play key={`${id ?? ''}/${arg ?? ''}`} mode={mode} lines={rep.lines} player={player} onGame={onGame} onPuzzlesFound={() => setBotFound((n) => n + 1)} startColor={id === 'w' || id === 'b' ? id : undefined} />
  } else if (page === 'puzzles') body = <PuzzleSession key={(id ?? 'all') + (arg ?? '')} puzzles={puzzles} progress={progress} filter={weaknessFilter(id, arg)} doneKey={id === 'phase' && arg ? 'focus:phase:' + arg : undefined} />
  else if (page === 'threats') body = <ThreatSession key={(id ?? 'all') + (arg ?? '')} puzzles={puzzles} progress={progress} category={id && id in CATEGORY ? (id as Category) : undefined} games={id === 'games' ? arg?.split(',') : undefined} color={id === 'color' && (arg === 'w' || arg === 'b') ? arg : undefined} />
  else if (page === 'afterwards') body = <Afterwards />
  else if (page === 'armoury') body = <ArmouryScreen key={(id ?? '') + '/' + (arg ?? '')} id={id} stage={arg} />
  else if (page === 'weaknesses') body = <Weaknesses puzzles={puzzles} player={player} />
  else if (page === 'trophies') body = <Trophies achievements={trophies} />
  else if (page === 'accuracy') body = <Accuracy player={player} />
  else if (page === 'attacks') body = <Attacks rep={rep} />
  else if (page === 'map') body = <OpeningMap rep={rep} side={id} />
  else if (page === 'surprise') body = <Surprise rep={rep} progress={progress} side={id === 'b' ? 'b' : 'w'} />
  else if (page === 'watch') body = <Watch id={id} arg={arg} lines={rep.lines} />
  else if (page === 'daily') body = <DailySession rep={rep} puzzles={puzzles} progress={progress} />
  else if (page === 'path') body = <Home rep={rep} progress={progress} puzzles={puzzles} analyzer={analyzer} player={player} trophies={trophies} />
  else if (page === 'king') body = <KingStation id={id} sub={arg} rep={rep} />
  else if (page === 'tent') body = <Training rep={rep} progress={progress} puzzles={puzzles} player={player} analyzer={analyzer} />
  else if (page === 'connect') body = <Connect key={id ?? ''} step={id} player={player} onPlayer={setPlayerState} analyzer={analyzer} puzzles={puzzles} />
  else if (page === 'games') body = <YourGames player={player} puzzles={puzzles} />
  else if (page === 'mistake') body = <MistakeOne id={decodeURIComponent(id ?? '')} puzzles={puzzles} progress={progress} />
  else if (page === 'warmup') body = <WarmUp rep={rep} />
  else if (page === 'habits') body = <Habits rep={rep} />
  else if (page === 'quests') body = <QuestBook />
  else if (page === 'mirror') body = <Mirror />
  else if (page === 'atlas') body = <Atlas rep={rep} />
  else if (page === 'threat-check') body = <ThreatCheck />
  else if (page === 'rush') body = <SquareRush />
  else if (page === 'journey') body = RealMapReady ? <RealMapReady /> : <Suspense fallback={null}><RealMap /></Suspense>
  else if (page === 'painted') body = <KingStamps />
  // structure v2 (Lu, 27.11.2026, docs/APP_PLAN.md): the pages of the Duolingo bar
  else if (page === 'progress' || page === 'white' || page === 'black' || page === 'story' || page === 'profile' || page === 'today' || page === 'analyses')
    body = <SectionPage key={page} section={page} player={player} puzzles={puzzles.puzzles} progress={progress} rep={rep} />
  else if (page === 'wheel') body = <WheelTest />
  else if (page === 'opening' && id) body = <OpeningPath key={id} id={decodeURIComponent(id)} rep={rep} player={player} puzzles={puzzles.puzzles} />
  else if (page === 'my-habits') body = <MyHabits key={id ?? ''} focus={id} player={player} puzzles={puzzles.puzzles} />
  else if (page === 'last-game') body = <GameReview key={id ?? ''} uuid={id ? decodeURIComponent(id) : undefined} player={player} puzzles={puzzles.puzzles} onPuzzlesAdded={() => setBotFound((n) => n + 1)} />
  else if (page === 'together') body = <Together progress={progress} puzzles={puzzles.puzzles} player={player} />
  else if (page === 'diary') body = <Diary />
  else if (page === 'puzzle-rush') body = <PuzzleRush puzzles={puzzles} player={player} />
  else if (page === 'opening-rush') body = id ? <OpeningRush key={id} rep={rep} keys={decodeURIComponent(id)} /> : <OpeningRushHome rep={rep} />
  else if (page === 'black-system') body = <BlackSystemScreen rep={rep} /> // was #/black until 27.11. – #/black is the Black page now
  else if (page === 'black-course') body = <BlackCourse rep={rep} />
  else if (page === 'workout') body = <Workout puzzles={puzzles} progress={progress} player={player} />
  else if (page === 'comeback') body = <Comeback key={player} puzzles={puzzles} progress={progress} player={player} />
  else if (page === 'road') body = <KingFastTravel />
  else if (page === 'check') body = <ChessCheck rep={rep} />
  else if (page === 'portal') body = <Portal rep={rep} />
  else if (page === 'encounter') body = <Encounter key={id ?? ''} to={id} rep={rep} />
  else body = redirect ? null : (
      loadKing().intro ? (
        <HomeHub rep={rep} progress={progress} puzzles={puzzles} player={player} onPuzzlesAdded={() => setBotFound((n) => n + 1)} />
      ) : (
        <KingHome>
          <HomeHub rep={rep} progress={progress} puzzles={puzzles} player={player} onPuzzlesAdded={() => setBotFound((n) => n + 1)} />
        </KingHome>
      )
    )

  return (
    <main className="app">
      <header className="top">
        <button type="button" className="brand" onClick={() => go('')}>Hoppy</button>
        <div className="top-actions">
          <MuteButton key={page ?? ''} />
          <button type="button" className="settings-link" onClick={() => go('settings')}>Settings</button>
        </div>
      </header>
      {page === 'path' && named && <InstallBanner />}
      <Suspense fallback={<Loading />}>{body}</Suspense>
    </main>
  )
}

const MERGED: Record<string, string> = { camp: 'today', world: 'painted', realmap: 'journey', proto: '' }

function hasStoredPlayer() {
  try {
    return !!localStorage.getItem('chess-trainer-player')
  } catch {
    return false
  }
}

// The opening map's surprise mode: a random line of one side, so you meet the other side's answers
// in no fixed order – like in a real game.
function Surprise({ rep, progress, side }: { rep: ReturnType<typeof useRepertoire>; progress: ReturnType<typeof useProgress>; side: 'w' | 'b' }) {
  // Only lines you have learned and played once: new ones start with Learn on the map or the overview
  const pool = rep.lines.filter((l) => l.source !== 'import' && l.side === side && rep.srs.get(l.id))
  const pick = (not?: string) => {
    const rest = pool.length > 1 ? pool.filter((l) => l.id !== not) : pool
    return rest[Math.floor(Math.random() * rest.length)]?.id
  }
  const [id, setId] = useState(() => pick())
  const [count, setCount] = useState(1)
  const line = rep.lines.find((l) => l.id === id)
  if (!line) {
    return (
      <div className="screen">
        <div className="done">
          <div className="done-title">Learn a few lines first</div>
          <p>Hoppy surprises you with lines you have already played once. Open a line on the map, tap Learn, then Play.</p>
          <div className="done-actions">
            <button type="button" className="primary" onClick={() => go('map/' + side)}>To the map</button>
          </div>
        </div>
      </div>
    )
  }
  return (
    <Drill
      key={`${line.id}/${count}`}
      line={line}
      progress={`Surprise ${count}`}
      onDone={async (m, clean) => ({ srs: await rep.recordDrill(line.id, m, clean), reward: await progress.recordDrill(m) })}
      after={(restart) => (
        <>
          <button type="button" onClick={restart}>Again</button>
          <button type="button" onClick={() => go('map/' + side)}>Map</button>
          <button type="button" className="primary" onClick={() => { setId(pick(line.id)); setCount(count + 1) }}>Next surprise</button>
        </>
      )}
    />
  )
}

// Drill all due lines one after another. The list is fixed when the session starts.
function Review({ rep, progress }: { rep: ReturnType<typeof useRepertoire>; progress: ReturnType<typeof useProgress> }) {
  const [queue] = useState(() => rep.lines.filter((l) => isDue(rep.srs.get(l.id), Date.now())).map((l) => l.id))
  const [index, setIndex] = useState(0)
  const line = rep.lines.find((l) => l.id === queue[index])

  if (!line) {
    return (
      <div className="screen">
        <div className="done">
          <div className="done-title">{queue.length ? 'All due lines reviewed' : 'Nothing due'}</div>
          <div className="done-actions">
            {stationOrigin() ? (
              <button type="button" className="primary" onClick={() => go(stationOrigin()!)}>Back to the city</button>
            ) : (
              <button type="button" className="primary" onClick={() => go('')}>Overview</button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <Drill
      key={line.id}
      line={line}
      progress={`${index + 1} of ${queue.length}`}
      onDone={async (m, clean) => ({ srs: await rep.recordDrill(line.id, m, clean), reward: await progress.recordDrill(m) })}
      after={(restart) => (
        <>
          <button type="button" onClick={restart}>Again</button>
          <button type="button" className="primary" onClick={() => setIndex(index + 1)}>
            {index + 1 < queue.length ? 'Next line' : 'Finish'}
          </button>
        </>
      )}
    />
  )
}

// Due puzzles first, then up to 10 new ones (newest games first). The list is fixed when the session starts.
const NEW_PER_SESSION = 10

// With a category: only that kind of mistake – and when none is due, practise the oldest ones anyway.
function sessionQueue(puzzles: ReturnType<typeof usePuzzles>, prefix: 'p:' | 't:', keep: (p: Puzzle) => boolean): string[] {
  const now = Date.now()
  const pool = puzzles.puzzles.filter(keep)
  const due = pool.filter((p) => { const s = puzzles.srs.get(prefix + p.id); return s && isDue(s, now) })
  const fresh = pool.filter((p) => !puzzles.srs.get(prefix + p.id))
  const queue = [...due, ...fresh.slice(0, NEW_PER_SESSION)]
  if (!queue.length) {
    const rest = pool.map((p) => ({ p, at: puzzles.srs.get(prefix + p.id)?.due ?? 0 })).sort((a, b) => a.at - b.at)
    queue.push(...rest.slice(0, NEW_PER_SESSION).map((x) => x.p))
  }
  return queue.map((p) => p.id)
}

// A round from "My weaknesses": one kind (#/puzzles/<kind>), one game phase (#/puzzles/phase/<phase>) or one part of
// "Other" (#/puzzles/other/<part>) – Lu, 16.11.: "Middlegame oder Opening oder Endgame – dazu sollen die Übungen kommen"
function weaknessFilter(id?: string, arg?: string): ((p: Puzzle) => boolean) | undefined {
  if (id === 'phase' && arg) return (p) => phaseOf(p.fen) === arg
  // only the mistakes from games with White / Black (#/puzzles/color/w – the White and Black pages, 27.11.)
  if (id === 'color' && (arg === 'w' || arg === 'b')) return (p) => p.myColor === arg
  // only the mistakes of one game (#/puzzles/game/<uuid> – "Practise these mistakes" on Your last game, 28.11.)
  if (id === 'game' && arg) return (p) => p.gameUuid === arg
  // the mistakes of several games (#/puzzles/games/<uuid>,<uuid> – a period on the start page card, 01.12.)
  if (id === 'games' && arg) {
    const set = new Set(arg.split(','))
    return (p) => set.has(p.gameUuid)
  }
  if (id === 'other' && arg) return (p) => p.category === 'other' && otherKindOf(p) === arg
  if (id && id in CATEGORY) return (p) => p.source !== 'bot' && p.category === id // your chess.com games only (01.12.)
  return undefined
}

function PuzzleSession({ puzzles, progress, filter, doneKey }: { puzzles: ReturnType<typeof usePuzzles>; progress: ReturnType<typeof useProgress>; filter?: (p: Puzzle) => boolean; doneKey?: string }) {
  const category = !!filter
  const [queue] = useState(() =>
    filter ? sessionQueue(puzzles, 'p:', filter) : [...puzzles.due, ...puzzles.fresh.slice(0, NEW_PER_SESSION)].map((p) => p.id),
  )
  const [index, setIndex] = useState(0)
  const [slips, setSlips] = useState(0)
  const puzzle = puzzles.puzzles.find((p) => p.id === queue[index])
  // a round of one phase from today's path (Lu, 16.11.): the whole round done = the weakness level is done
  const finished = !puzzle && queue.length > 0 && index >= queue.length
  useEffect(() => {
    if (finished && doneKey) report(doneKey, slips === 0 ? 3 : slips <= 2 ? 2 : 1)
  }, [finished, doneKey, slips])

  if (!puzzle) {
    return (
      <div className="screen">
        <div className="done">
          <div className="done-title">{queue.length ? 'All puzzles done for now' : 'No puzzles yet'}</div>
          {!queue.length && <p>Analyse your chess.com games on the overview first.</p>}
          <div className="done-actions">
            {category ? (
              // a round of one weakness (started on "My weaknesses"): back there, the next one is waiting (Lu, 16.11.)
              <>
                <button type="button" onClick={() => go('')}>Overview</button>
                <button type="button" className="primary" onClick={() => go('weaknesses')}>My weaknesses</button>
              </>
            ) : stationOrigin() ? (
              <button type="button" className="primary" onClick={() => go(stationOrigin()!)}>Back to the city</button>
            ) : (
              <button type="button" className="primary" onClick={() => go('')}>Overview</button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <PuzzleView
      key={puzzle.id}
      puzzle={puzzle}
      progress={`${index + 1} of ${queue.length}`}
      onSolved={async (m) => {
        setSlips((n) => n + m)
        return { srs: await puzzles.record(puzzle.id, m), reward: await progress.recordPuzzle(m) }
      }}
      onNext={() => setIndex(index + 1)}
      isLast={index + 1 >= queue.length}
    />
  )
}

// "What's the threat?" positions: mistakes where the opponent could punish, with the stored answer
// `color` (27.11.): only positions from games with White / Black – the White and Black pages
function ThreatSession({ puzzles, progress, category, games, color }: { puzzles: ReturnType<typeof usePuzzles>; progress: ReturnType<typeof useProgress>; category?: Category; games?: string[]; color?: 'w' | 'b' }) {
  // `games`: only the positions from these games (after a real game: "where would the watch have helped?")
  const [queue] = useState(() =>
    games
      ? puzzles.puzzles.filter((p) => games.includes(p.gameUuid) && !!p.refutation && !!p.category && CATEGORY[p.category].family === 'opponent').map((p) => p.id)
      // only your own chess.com games (01.12.: games against the Hoppy bot were in it too)
      : sessionQueue(puzzles, 't:', (p) => p.source !== 'bot' && !!p.refutation && !!p.category && CATEGORY[p.category].family === 'opponent' && (!category || p.category === category) && (!color || p.myColor === color)),
  )
  const [index, setIndex] = useState(0)
  const puzzle = puzzles.puzzles.find((p) => p.id === queue[index])

  if (!puzzle) {
    return (
      <div className="screen">
        <div className="done">
          <div className="done-title">{queue.length ? 'Well done – that was the whole round' : 'Nothing here yet'}</div>
          {!queue.length && <p>These positions come from your analysed games. Older ones are still being sorted – try again in a few minutes.</p>}
          <div className="done-actions">
            <button type="button" onClick={() => go('')}>Overview</button>
            <button type="button" className="primary" onClick={() => go('weaknesses')}>My weaknesses</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <ThreatView
      key={puzzle.id}
      puzzle={puzzle}
      progress={`${index + 1} of ${queue.length}`}
      onSolved={async (m) => ({ srs: await puzzles.record(puzzle.id, m, 't:'), reward: await progress.recordPuzzle(m) })}
      onNext={() => setIndex(index + 1)}
      isLast={index + 1 >= queue.length}
    />
  )
}

// "Today's cards": everything the review schedule says is due today – lines, puzzles and threats –
// in one mixed round, like flash cards. Fixed when the round starts.
function DailySession({ rep, puzzles, progress }: { rep: ReturnType<typeof useRepertoire>; puzzles: ReturnType<typeof usePuzzles>; progress: ReturnType<typeof useProgress> }) {
  const [queue] = useState(() => dailyQueue(rep.lines, rep.srs, puzzles.puzzles, puzzles.srs))
  const [index, setIndex] = useState(0)
  const item = queue[index]
  const label = `Card ${index + 1} of ${queue.length}`
  const next = () => setIndex(index + 1)

  if (!item) {
    return (
      <div className="screen">
        <div className="done">
          <Mascot mood="cheer" />
          <div className="done-title">{queue.length ? 'All cards done for today!' : 'No cards due today'}</div>
          <p>{queue.length ? 'Everything you learned is fresh again. Come back tomorrow for new cards.' : 'Learn a new line or play a game – new cards come from everything you practise.'}</p>
          <div className="done-actions">
            <button type="button" onClick={() => go('play')}>Play a game</button>
            {stationOrigin() ? (
              <button type="button" className="primary" onClick={() => go(stationOrigin()!)}>Back to the city</button>
            ) : (
              <button type="button" className="primary" onClick={() => go('')}>Overview</button>
            )}
          </div>
        </div>
      </div>
    )
  }
  if (item.kind === 'line') {
    const line = rep.lines.find((l) => l.id === item.id)
    if (!line) return <SkipCard onNext={next} />
    return (
      <Drill
        key={`${index}-${line.id}`}
        line={line}
        progress={label}
        onDone={async (m, clean) => ({ srs: await rep.recordDrill(line.id, m, clean), reward: await progress.recordDrill(m) })}
        after={() => <button type="button" className="primary" onClick={next}>{index + 1 < queue.length ? 'Next card' : 'Finish'}</button>}
      />
    )
  }
  const puzzle = puzzles.puzzles.find((p) => p.id === item.id)
  if (!puzzle) return <SkipCard onNext={next} />
  const isLast = index + 1 >= queue.length
  return item.kind === 'puzzle' ? (
    <PuzzleView key={`${index}-${puzzle.id}`} puzzle={puzzle} progress={label} onSolved={async (m) => ({ srs: await puzzles.record(puzzle.id, m), reward: await progress.recordPuzzle(m) })} onNext={next} isLast={isLast} />
  ) : (
    <ThreatView key={`${index}-${puzzle.id}`} puzzle={puzzle} progress={label} onSolved={async (m) => ({ srs: await puzzles.record(puzzle.id, m, 't:'), reward: await progress.recordPuzzle(m) })} onNext={next} isLast={isLast} />
  )
}

// A card whose line or puzzle is gone (e.g. an import was deleted): just move on
function SkipCard({ onNext }: { onNext: () => void }) {
  useEffect(() => onNext(), [onNext])
  return null
}

// Normally gone in a blink. If it takes longer, say why and what helps.
function Loading() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 4000)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className="screen">
      <p className="loading">Loading repertoire …</p>
      {slow && (
        <div className="explain wrong">
          <div className="move">This takes too long</div>
          <p>
            {isDbBlocked()
              ? 'Another Hoppy tab or window is still open with an older version. Close all other Hoppy tabs, then reload this one.'
              : 'Close all other Hoppy tabs, then reload this page.'}
          </p>
          <button type="button" className="primary" onClick={() => window.location.reload()}>Reload</button>
        </div>
      )}
    </div>
  )
}

export default App
