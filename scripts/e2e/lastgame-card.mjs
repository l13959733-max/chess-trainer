// Klicktest Startseiten-Karte ohne „Full analysis“ (17.12.2026): Schlüsselmomente + Niveau direkt in der Karte
import { createRequire } from 'module'
const { chromium } = createRequire(import.meta.url)('playwright')
const U = process.argv[2], OUT = process.argv[3] ?? '.'
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' // chess.com sperrt HeadlessChrome
const b = await chromium.launch(); const errs = []
const p = await (await b.newContext({ viewport: { width: 393, height: 873 }, isMobile: true, hasTouch: true, userAgent: UA })).newPage()
p.on('pageerror', (e) => errs.push(e.message))
await p.addInitScript(() => { localStorage.setItem('chess-trainer-name', 'Lu'); localStorage.setItem('chess-trainer-player', 'l0o2'); localStorage.setItem('chess-trainer-king', JSON.stringify({ intro: true, here: 'kannauj', beaten: [] })) })
await p.goto(U + '#/')
await p.waitForSelector('.lg-km, .lg-tip', { timeout: 300000 }); await p.waitForTimeout(1000)
console.log('Full analysis noch da:', await p.locator('text=Full analysis').count())
console.log('Niveau-Zeile:', await p.locator('.lg-lvl').count() ? await p.locator('.lg-lvl').innerText() : '(keine – Partie ohne Vergleich)')
console.log('Momente sichtbar:', await p.locator('.lg-km > .lg-m').count(), '· mehr-Klappe:', await p.locator('.lg-km summary').count())
await p.screenshot({ path: OUT + '/a-karte.png', fullPage: true })
if (await p.locator('.lg-mh').count()) {
  await p.locator('.lg-mh').first().click(); await p.waitForTimeout(500)
  await p.locator('.lg-m').first().scrollIntoViewIfNeeded()
  await p.screenshot({ path: OUT + '/b-offen.png' })
  await p.click('.lg-ml:has-text("Show on the board")'); await p.waitForTimeout(800)
  await p.locator('.lg-m').first().scrollIntoViewIfNeeded()
  await p.screenshot({ path: OUT + '/c-brett.png' })
}
console.log('JS-Fehler:', errs); await b.close()
