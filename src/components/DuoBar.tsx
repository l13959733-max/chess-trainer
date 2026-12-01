// Until 01.12.2026 this was the bar at the bottom (🔥 start · ♔ White · ♚ Black · 📊 Progress · 🧭 Story, Lu 27.11.),
// then for a few hours a round Start button. Lu, 01.12.: "überall den gleichen Zurück-Pfeil oben wie davor" – every
// page has its own arrow top left now (lib/returnTo goBack), so this draws nothing. Kept so the pages need no change.
export type DuoTab = 'home' | 'white' | 'black' | 'progress' | 'story'

export function DuoBar(_props: { active: DuoTab | null }) {
  return null
}
