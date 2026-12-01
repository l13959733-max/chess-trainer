import { go } from '../hooks/useHashRoute'

// Until 01.12.2026 this was the bar at the bottom (🔥 start · ♔ White · ♚ Black · 📊 Progress · 🧭 Story, Lu 27.11.).
// Lu, 01.12. (Entwurf): "die Navbar entfernen" – White and Black are cards on the start page, Progress is the second
// side of the big card, the story sits in the profile. What is left on every other page is ONE small round button
// back to the start page, so no page is a dead end. The old bar is in git (commit before "Entwurf: no bar").
export type DuoTab = 'home' | 'white' | 'black' | 'progress' | 'story'

// (the start page itself has no DuoBar; pages that were "home" in the bar – Today, Profile – need the way back too)
export function DuoBar(_props: { active: DuoTab | null }) {
  return (
    <button type="button" className="duo-home" onClick={() => go('')} aria-label="Back to the start page">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 11.2 12 4l9 7.2" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /><path d="M5.5 10v9.5h5v-5.5h3v5.5h5V10" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" /></svg>
    </button>
  )
}
