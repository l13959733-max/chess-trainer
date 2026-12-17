// The comeback workout #/comeback (Lu, 17.12.2026: "ich hab mit meiner Freundin gespielt, sie hat alles vorgesagt,
// jetzt sehe ich die Züge nicht mehr – ich brauche ein intensives Workout aus meinen letzten Partien, direkt auf der
// Startseite"). Your last rapid games are checked, then you go through YOUR mistakes from them, newest game first.
// Intensive = a position you miss comes back a few tasks later, until you solve it without a wrong move.
import type { Puzzle } from './db'

export const COMEBACK_GAMES = 20 // the last 20 rapid games (as everywhere else in the app)
export const COMEBACK_SIZE = 15 // positions in one round
export const RETRY_GAP = 3 // a missed position comes back after 3 other tasks
export const MAX_COMEBACKS = 3 // … at most 3 times in one round, then it waits for the next day (spaced repetition)

export interface ComebackRound {
  player: string
  queue: string[] // puzzle ids in the order they are played; missed ones are put in again
  i: number // the task now
  misses: Record<string, number> // how often a position came back
  clean: string[] // positions solved without a wrong move (in this round)
  firstTry: number // of those: right on the first sight
  slips: number // wrong moves in the whole round
  size: number // different positions in the round
}

// The mistakes from these games (uuids newest first), newest game first and in the order they happened,
// positions already done clean in an earlier comeback round last
export function comebackPositions(puzzles: Puzzle[], uuids: string[], player: string, cleared: Set<string> = new Set()): Puzzle[] {
  const at = new Map(uuids.map((u, i) => [u, i]))
  return puzzles
    .filter((p) => p.source !== 'bot' && (p.player ?? player) === player && p.gameUuid !== undefined && at.has(p.gameUuid))
    .sort((a, b) => Number(cleared.has(a.id)) - Number(cleared.has(b.id)) || at.get(a.gameUuid!)! - at.get(b.gameUuid!)! || a.ply - b.ply)
}

export function newRound(player: string, ids: string[], size = COMEBACK_SIZE): ComebackRound {
  const queue = ids.slice(0, size)
  return { player, queue, i: 0, misses: {}, clean: [], firstTry: 0, slips: 0, size: queue.length }
}

// After a task: solved clean → done; with a wrong move → it comes back RETRY_GAP tasks later (at most MAX_COMEBACKS times)
export function afterTask(r: ComebackRound, mistakes: number): ComebackRound {
  const id = r.queue[r.i]
  if (id === undefined) return r
  const misses = r.misses[id] ?? 0
  const queue = [...r.queue]
  const next: ComebackRound = { ...r, queue, i: r.i + 1, slips: r.slips + mistakes, misses: { ...r.misses } }
  if (mistakes === 0) {
    if (!r.clean.includes(id)) next.clean = [...r.clean, id]
    if (misses === 0 && !r.queue.slice(0, r.i).includes(id)) next.firstTry = r.firstTry + 1
  } else if (misses < MAX_COMEBACKS) {
    next.misses[id] = misses + 1
    queue.splice(Math.min(r.i + 1 + RETRY_GAP, queue.length), 0, id)
  }
  return next
}

export const isDone = (r: ComebackRound) => r.i >= r.queue.length
// is this task a position you have already seen in this round?
export const isComeback = (r: ComebackRound) => r.queue.slice(0, r.i).includes(r.queue[r.i])
// tasks still ahead that are a second (third …) look at a position
export const comingBack = (r: ComebackRound) => r.queue.slice(r.i).filter((id, k) => r.queue.slice(0, r.i + k).includes(id)).length
