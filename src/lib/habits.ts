// "My habits" (prototype, Lu 01.12.2026: "gute und schlechte Habits erkennen, für die guten belohnen, für die schlechten
// ein Training"). One card per habit instead of one list per kind of exercise. Every habit is checked game by game
// in your real chess.com rapid games – kept or broken – from what the app already has: the kinds of mistakes Hoppy
// found (lib/progressStats Mistake.kind), the clock of every move and the first moves of the game.
// A game that cannot say anything about a habit (not checked yet, too short) counts for nothing (null).
import type { Kind, PGame } from './progressStats'

export type HabitId = 'threat' | 'guard' | 'free' | 'checks' | 'clean' | 'castle' | 'clock'

export interface Step {
  title: string
  sub: string
  to: string // the page that trains it
}
export interface HabitDef {
  id: HabitId
  icon: string
  title: string // said as the good habit, the same everywhere
  broken: string // what happens when it is broken
  rule: string
  needsCheck: boolean // only games Hoppy checked with the engine can say something
  kept: (g: PGame) => boolean | null
  steps: Step[] // the training, in this order: see it → stop it → use it
}

const noKinds = (ks: Kind[]) => (g: PGame) => (g.analysed ? !g.mistakes.some((m) => ks.includes(m.kind)) : null)
const PLAY: Step = { title: 'Use it', sub: 'A game against Hoppy – the Safety check helps', to: 'play' }

export const HABITS: HabitDef[] = [
  {
    id: 'threat', icon: '🗼', title: 'Check the threat', broken: 'Threat not seen',
    rule: 'After every move of your opponent, ask: what does it attack now?',
    needsCheck: true, kept: noKinds(['i', 't', 'a']),
    steps: [
      // (until 01.12. step 1 was the daily Threat Check – a Lichess puzzle, the same for everyone, not from your games;
      // Lu: "ich glaube es ist nicht aus den Spielen generiert" – it stays on the Daily card only)
      { title: 'See it', sub: 'Play the threat your opponent had – from your games', to: 'threats/ignored-threat' },
      { title: 'Stop it', sub: 'Find the move that stops it – in your own positions', to: 'puzzles/ignored-threat' },
      PLAY,
    ],
  },
  {
    id: 'guard', icon: '🛡️', title: 'Guard your pieces', broken: 'Piece left hanging',
    rule: 'Before you let go of a piece: who attacks that square, and who protects it?',
    needsCheck: true, kept: noKinds(['h', 'u']),
    steps: [
      { title: 'See it', sub: 'Take the piece your opponent could take – from your games', to: 'threats/hung-piece' },
      { title: 'Stop it', sub: 'Find the safe move – in your own positions', to: 'puzzles/hung-piece' },
      PLAY,
    ],
  },
  {
    id: 'free', icon: '🎁', title: 'Take what’s free', broken: 'Free piece not taken',
    rule: 'Before you move, ask: can I take something for free?',
    needsCheck: true, kept: noKinds(['f']),
    steps: [
      { title: 'Find it', sub: 'The free pieces you left – from your games', to: 'puzzles/free-piece' },
      { title: 'Fast', sub: 'Puzzle Rush – 3 minutes', to: 'puzzle-rush' },
      PLAY,
    ],
  },
  {
    id: 'checks', icon: '⚡', title: 'Look at checks first', broken: 'Mate or trick missed',
    rule: 'Always look at your checks and captures first – one of them might win.',
    needsCheck: true, kept: noKinds(['M', 'm']),
    steps: [
      { title: 'Mates', sub: 'The mates you missed – from your games', to: 'puzzles/missed-mate' },
      { title: 'Tricks', sub: 'The winning tricks you missed', to: 'puzzles/missed-tactic' },
      { title: 'Fast', sub: 'Puzzle Rush – 3 minutes', to: 'puzzle-rush' },
    ],
  },
  {
    id: 'clean', icon: '✨', title: 'Clean games', broken: 'A big mistake in the game',
    rule: 'A game without one big mistake – that is how ratings go up.',
    needsCheck: true, kept: (g) => (g.analysed ? g.mistakes.length === 0 : null),
    steps: [],
  },
  {
    id: 'castle', icon: '🏰', title: 'Castle early', broken: 'King left in the middle',
    rule: 'Castle in the first 10 moves – your king is safe and your rook joins the game.',
    needsCheck: false, kept: castledEarly,
    steps: [
      { title: 'White', sub: 'Your White openings – learn the lines up to castling', to: 'white' },
      { title: 'Black', sub: 'Your Black openings – learn the lines up to castling', to: 'black' },
      PLAY,
    ],
  },
  {
    id: 'clock', icon: '⏱️', title: 'Keep time on the clock', broken: 'Time trouble',
    rule: 'Never drop under a tenth of your time: think long when something happens, play fast when nothing does.',
    needsCheck: false, kept: (g) => (g.moves >= 15 ? g.clockMoves[4] === 0 : null),
    steps: [],
  },
]

// castled within your first 10 moves (sans holds the first 24 half-moves of the game, without + # ! ?)
export function castledEarly(g: PGame): boolean | null {
  const mine = g.sans.filter((_, i) => (g.color === 'w' ? i % 2 === 0 : i % 2 === 1)).slice(0, 10)
  if (mine.some((s) => s === 'O-O' || s === 'O-O-O')) return true
  return mine.length < 10 ? null : false // a game that ended early says nothing
}

export interface HabitResult {
  def: HabitDef
  last: boolean[] // the newest games that say something, oldest first (for the dots)
  kept: number // in the window
  of: number
  before: { kept: number; of: number } | null // the window before, to see a trend
  streak: number // kept in a row, up to the newest game
  good: boolean
  trend: 'up' | 'down' | 'same' | null
}

export const WINDOW = 20
export const MIN_GAMES = 8 // fewer games than this say nothing about a habit
const GOOD = 0.7 // kept in 70 % of the games = a good habit

export function habitResult(def: HabitDef, games: PGame[], window = WINDOW): HabitResult | null {
  const said = [...games].sort((a, b) => a.t - b.t).map((g) => def.kept(g)).filter((k): k is boolean => k !== null)
  const now = said.slice(-window)
  if (now.length < MIN_GAMES) return null
  const prev = said.slice(-2 * window, -window)
  const kept = now.filter(Boolean).length
  let streak = 0
  for (let i = now.length - 1; i >= 0 && now[i]; i--) streak++
  const before = prev.length >= MIN_GAMES ? { kept: prev.filter(Boolean).length, of: prev.length } : null
  // a change of less than 10 points is noise on 20 games
  const d = before ? kept / now.length - before.kept / before.of : 0
  return {
    def,
    last: now.slice(-10),
    kept,
    of: now.length,
    before,
    streak,
    good: kept / now.length >= GOOD,
    trend: before ? (d >= 0.1 ? 'up' : d <= -0.1 ? 'down' : 'same') : null,
  }
}

export function habitResults(games: PGame[]): HabitResult[] {
  return HABITS.map((h) => habitResult(h, games)).filter((r): r is HabitResult => !!r)
}

// One game, every habit that game can say something about (Lu, 01.12.: the habits right in "Your last game").
// "Clean games" is the sum of the others, so it is left out here.
export function gameHabits(g: PGame): { def: HabitDef; kept: boolean }[] {
  return HABITS.filter((h) => h.id !== 'clean')
    .map((def) => ({ def, kept: def.kept(g) }))
    .filter((x): x is { def: HabitDef; kept: boolean } => x.kept !== null)
}
