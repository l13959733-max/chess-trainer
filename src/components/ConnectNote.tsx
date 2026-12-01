import { go } from '../hooks/useHashRoute'

// Shown where chess.com games would be, on a phone without a chess.com account (UX check 01.12.):
// a friendly next step instead of "chess.com did not answer" or a "Loading …" that never ends
export function ConnectNote({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`connect-note${compact ? ' compact' : ''}`}>
      <b>Connect your chess.com games</b>
      <span>Hoppy then checks every game you play and turns your mistakes into puzzles.</span>
      <button type="button" className="connect-btn" onClick={() => go('connect')}>Connect chess.com</button>
    </div>
  )
}
