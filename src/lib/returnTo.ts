// The line opened last (learn, drill, play on), so the overview can show it again; other screens forget it
let returnTo: string | null = null
// The page the line was opened from (the opening path or a station on the world map)
let origin: string | null = null

export function rememberLine(id: string | null) {
  returnTo = id
}

export function lastLine(): string | null {
  return returnTo
}

export function rememberOrigin(route: string) {
  origin = route
}

// Coming back from a line to the start page: go back to where the line was opened instead
export function backFromLine(): string | null {
  return returnTo && origin ? origin : null
}

// A line opened from a station on the world map: "Continue" leads on through that station
export function stationOrigin(): string | null {
  return origin?.startsWith('king/') ? origin : null
}

// A page opened from My habits (Lu, 01.12.: the old pages stay, My habits links to them) goes back there.
// Kept in sessionStorage for exactly that page; read once.
const BACK = 'hoppy-back-to'
export function openFrom(from: string, to: string) {
  try {
    sessionStorage.setItem(BACK, JSON.stringify({ from, to }))
  } catch {
    // back goes to the page's usual place
  }
}
export function backOr(page: string, usual: string): string {
  try {
    const b = JSON.parse(sessionStorage.getItem(BACK) ?? 'null') as { from: string; to: string } | null
    sessionStorage.removeItem(BACK)
    return b && b.to === page ? b.from : usual
  } catch {
    return usual
  }
}

// The arrow top left on every page (Lu, 01.12.: "überall den gleichen Zurück-Pfeil oben wie davor"): one step back in
// the app; opened straight from a link (nothing to go back to) it goes to the start page instead
export function goBack(fallback = '') {
  if (window.history.length > 1) window.history.back()
  else window.location.hash = '#/' + fallback
}
