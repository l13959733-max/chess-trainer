// Chess.com public API (no login needed). Requests run one after another, as chess.com asks.
export const USERNAME = 'l0o2' // Lu, the default player
const API = 'https://api.chess.com/pub/player/'
const PLAYER_KEY = 'chess-trainer-player'

// Whose games this device analyses (each phone can have its own player, e.g. Lu's girlfriend johanzii).
// No account chosen → '' (UX check 01.12.: a stranger must never get Lu's games). Phones that were set up
// before keep Lu's account: keepOldPlayer() writes it once, so nothing changes there.
export function getPlayer(): string {
  try {
    return localStorage.getItem(PLAYER_KEY) || ''
  } catch {
    return ''
  }
}

// Once at start: a phone that already has a name but never chose a player used Lu's account until now – keep it
export function keepOldPlayer(named: boolean) {
  try {
    if (named && !localStorage.getItem(PLAYER_KEY)) localStorage.setItem(PLAYER_KEY, USERNAME)
  } catch {
    // storage blocked: this visit runs without an account
  }
}

export function setPlayer(name: string) {
  try {
    localStorage.setItem(PLAYER_KEY, name.trim().toLowerCase())
  } catch {
    // not saved; stays for this visit only through the caller's state
  }
}

// Has this phone chosen its chess.com player? (getPlayer falls back to Lu's account otherwise)
export function hasOwnPlayer(): boolean {
  try {
    return !!localStorage.getItem(PLAYER_KEY)
  } catch {
    return false
  }
}

// For "Is this you?": the name as chess.com spells it, the picture (if any) and the rapid rating
export async function fetchProfile(name: string): Promise<{ username: string; avatar?: string; rapid: number | null } | null> {
  const res = await fetch(API + encodeURIComponent(name.trim().toLowerCase()))
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`chess.com answered ${res.status}`)
  const j = await res.json()
  const username = (j.username as string).toLowerCase()
  return { username, avatar: typeof j.avatar === 'string' ? j.avatar : undefined, rapid: await fetchRapidRating(username).catch(() => null) }
}

// The chess.com username as chess.com spells it, or null when there is no such player
export async function findPlayer(name: string): Promise<string | null> {
  const res = await fetch(API + encodeURIComponent(name.trim().toLowerCase()))
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`chess.com answered ${res.status}`)
  return ((await res.json()).username as string).toLowerCase()
}

// Current rapid rating on chess.com (null if the player has none)
export async function fetchRapidRating(user: string): Promise<number | null> {
  const res = await fetch(`${API}${encodeURIComponent(user)}/stats`)
  if (!res.ok) return null
  const rating = (await res.json()).chess_rapid?.last?.rating
  return typeof rating === 'number' ? rating : null
}

// Storage keys: Lu's records keep their original keys, other players' records are prefixed
export function gameKey(player: string, uuid: string): string {
  return player === USERNAME ? uuid : `${player}:${uuid}`
}

export function ownerOfKey(key: string): string {
  const i = key.indexOf(':')
  return i === -1 ? USERNAME : key.slice(0, i)
}

export interface ChessComGame {
  uuid: string
  url: string
  pgn: string
  end_time: number
  time_class: string
  rules: string
  rated: boolean
  white: { username: string; result: string; rating: number }
  black: { username: string; result: string; rating: number }
  accuracies?: { white: number; black: number } // only when the game was reviewed on chess.com
}

export async function fetchArchives(user = USERNAME): Promise<string[]> {
  if (!user) return [] // no chess.com account on this phone: no games, no request
  const res = await fetch(`${API}${user}/games/archives`)
  if (!res.ok) throw new Error(`chess.com answered ${res.status} for the archive list`)
  return (await res.json()).archives as string[]
}

export async function fetchMonth(url: string): Promise<ChessComGame[]> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`chess.com answered ${res.status} for ${url.split('/games/')[1]}`)
  return (await res.json()).games as ChessComGame[]
}

// Only rapid and daily standard chess, as in the spec.
export function isTrainingGame(g: ChessComGame, user = USERNAME): boolean {
  const mine = [g.white.username, g.black.username].some((u) => u.toLowerCase() === user.toLowerCase())
  return mine && g.rules === 'chess' && (g.time_class === 'rapid' || g.time_class === 'daily') && !!g.pgn
}

export function myColor(g: ChessComGame, user = USERNAME): 'w' | 'b' {
  return g.white.username.toLowerCase() === user.toLowerCase() ? 'w' : 'b'
}
