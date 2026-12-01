import { useEffect, useMemo, useState } from 'react'
import { fetchArchives, fetchMonth, type ChessComGame } from '../lib/chesscom'
import { getGameRecords, type GameRecord, type Puzzle } from '../lib/db'
import { buildGames } from '../lib/progressStats'

// one fetch of the games per player for 10 minutes (the start page card switches between periods, 01.12.)
const FRESH = 10 * 60 * 1000
const cache = new Map<string, { at: number; p: Promise<ChessComGame[]>; games?: ChessComGame[] }>()
export function loadGames(player: string): Promise<ChessComGame[]> {
  const c = cache.get(player)
  if (c && Date.now() - c.at < FRESH) return c.p
  const entry: { at: number; p: Promise<ChessComGame[]>; games?: ChessComGame[] } = { at: Date.now(), p: Promise.resolve([]) }
  entry.p = fetchArchives(player)
    .then((months) => Promise.all(months.slice(-12).map((m) => fetchMonth(m).catch(() => [] as ChessComGame[]))))
    .then((all) => (entry.games = all.flat()))
  entry.p.catch(() => cache.delete(player))
  cache.set(player, entry)
  return entry.p
}
const cached = (player: string) => {
  const c = cache.get(player)
  return c && Date.now() - c.at < FRESH ? c.games ?? null : null
}

// the player's chess.com games turned into per-game numbers (also used by the White / Black pages of the prototype)
// `version`: read the checked games again when it changes (My habits, while Hoppy checks games)
export function useGames(player: string, puzzles: Puzzle[], version = 0) {
  const [games, setGames] = useState<ChessComGame[] | null>(() => cached(player))
  const [records, setRecords] = useState<GameRecord[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let gone = false
    loadGames(player)
      .then((all) => !gone && setGames(all))
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
    }
  }, [player])
  useEffect(() => {
    let gone = false
    getGameRecords(player).then((r) => !gone && setRecords(r)).catch(() => {})
    return () => {
      gone = true
    }
  }, [player, version])
  const G = useMemo(() => (games ? buildGames(games, player, records, puzzles) : null), [games, player, records, puzzles])
  return { G, games, failed }
}

