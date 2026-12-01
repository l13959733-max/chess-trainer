import { useEffect, useMemo, useRef, useState } from 'react'
import { getLook, setLook } from '../lib/look'
import { SpeakButton } from '../components/SpeakButton'
import { go } from '../hooks/useHashRoute'
import { reset as resetAnalyzer } from '../lib/analyzer'
import { clearSrs } from '../lib/db'
import { restartKing } from '../lib/king'
import { findPlayer, setPlayer } from '../lib/chesscom'
import { feedback, getFeedbackPrefs, setFeedbackPrefs } from '../lib/feedback'
import type { Line } from '../lib/pgn'
import { cleanName, getName, MAX_NAME, setName } from '../lib/profile'
import { TRY_IT, voiceTexts } from '../lib/speech'
import { CLONE_VOICE, isAllowedVoiceUrl, loadVoiceSettings, saveAll, savedCount, saveVoiceSettings } from '../lib/voice'

type Check = { kind: 'idle' } | { kind: 'checking' } | { kind: 'ok' } | { kind: 'fail'; why: string }

// `incoming` comes from a voice link (#/voice/<address>) made by the starter on the Mac.
interface Props {
  lines: Line[]
  player: string
  onPlayer: (name: string) => void
  incoming?: string // voice address from a voice link
  incomingPlayer?: string // chess.com name from a player link (#/player/<name>)
}

export function Settings({ incoming, lines, player, onPlayer, incomingPlayer }: Props) {
  const [url, setUrl] = useState('')
  const [voiceName, setVoiceName] = useState('stimme1')
  const [saved, setSaved] = useState(false)
  const [check, setCheck] = useState<Check>({ kind: 'idle' })
  const [fb, setFb] = useState(getFeedbackPrefs)
  const [look, setLookState] = useState(getLook)

  function toggle(key: 'sound' | 'haptics' | 'autoRead') {
    const next = { ...fb, [key]: !fb[key] }
    setFb(next)
    setFeedbackPrefs(next)
    if (next[key] && key !== 'autoRead') feedback.move('Nf3')
  }

  const [rejected, setRejected] = useState(false)
  const [name, setNameText] = useState(() => getName() ?? '')
  const [nameSaved, setNameSaved] = useState(false)
  const [account, setAccount] = useState(incomingPlayer ?? player)
  const [accountMsg, setAccountMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function saveAccount(name = account) {
    const wanted = name.trim()
    if (!wanted) return
    setAccountMsg({ ok: true, text: 'Looking up ' + wanted + ' on chess.com …' })
    try {
      const found = await findPlayer(wanted)
      if (!found) return setAccountMsg({ ok: false, text: `There is no chess.com player called “${wanted}”.` })
      if (found !== player) {
        await resetAnalyzer()
        setPlayer(found)
        onPlayer(found)
      }
      setAccount(found)
      setAccountMsg({ ok: true, text: `Puzzles now come from ${found}'s games. On the start page, tap “Analyse games”.` })
    } catch {
      setAccountMsg({ ok: false, text: 'chess.com did not answer. Check the internet connection and try again.' })
    }
  }

  // A player link (#/player/johanzii) sets the account right away
  useEffect(() => {
    if (incomingPlayer) saveAccount(incomingPlayer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingPlayer])
  const texts = useMemo(() => [...voiceTexts(lines), TRY_IT], [lines])
  const [clipCount, setClipCount] = useState<number | null>(null)
  const [saving, setSaving] = useState<'idle' | 'running' | 'error'>('idle')
  const stopSaving = useRef(false)

  useEffect(() => {
    savedCount(texts).then(setClipCount)
  }, [texts])

  async function saveVoice() {
    stopSaving.current = false
    setSaving('running')
    try {
      await saveAll(texts, setClipCount, () => stopSaving.current)
      setSaving('idle')
    } catch {
      setSaving('error')
    }
  }

  useEffect(() => {
    loadVoiceSettings().then((s) => {
      setVoiceName(s.voiceName)
      if (incoming && isAllowedVoiceUrl(incoming)) {
        setUrl(incoming)
        save(incoming, s.voiceName)
      } else {
        setUrl(s.serverUrl)
        if (incoming) setRejected(true)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming])

  async function save(address = url, name = voiceName) {
    await saveVoiceSettings({ serverUrl: address, voiceName: name })
    setSaved(true)
    if (!address.trim()) return setCheck({ kind: 'idle' })
    setCheck({ kind: 'checking' })
    try {
      // The voice changer serves its own page at "/": an answer means Mac, server and tunnel are up
      const res = await fetch(address.trim().replace(/\/+$/, '') + '/', { cache: 'no-store' })
      setCheck(res.ok ? { kind: 'ok' } : { kind: 'fail', why: `The server answered ${res.status}.` })
    } catch {
      setCheck({ kind: 'fail', why: 'No answer. Is the Mac on and are the voice changer and the tunnel running?' })
    }
  }

  return (
    <div className="screen">
      <div className="screen-head">
        <button type="button" className="back" onClick={() => go('')} aria-label="Back to overview">←</button>
        <div>
          <div className="eyebrow">Hoppy</div>
          <h2>Settings</h2>
        </div>
      </div>

      {/* UX check 01.12.: name → account → look → sound; "start again" moved to the very end (dangerous things go last) */}
      <div className="form">
        <label className="label" htmlFor="profile-name">Your name</label>
        <p className="note">Friends see it when they watch you play.</p>
        <input id="profile-name" type="text" value={name} maxLength={MAX_NAME} onChange={(e) => { setNameText(e.target.value); setNameSaved(false) }} />
        <button type="button" className="wide" disabled={!cleanName(name)} onClick={() => { setName(name); setNameSaved(true) }}>{nameSaved ? 'Saved ✓' : 'Save name'}</button>

        <div className="label">Chess.com account</div>
        <p className="note">Blunder puzzles come from this player's rapid and daily games. Each phone can have its own player.</p>
        <input
          id="chesscom-name"
          type="text"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={account}
          onChange={(e) => {
            setAccount(e.target.value)
            setAccountMsg(null)
          }}
          placeholder="chess.com username"
        />
        <button type="button" className="primary wide" onClick={() => saveAccount()}>Use this account</button>
        {accountMsg && <p className={accountMsg.ok ? 'good' : 'bad'} role="status">{accountMsg.text}</p>}

        <div className="label">Look</div>
        <div className="look-choice" role="radiogroup" aria-label="Look">
          {(['playful', 'calm'] as const).map((l) => (
            <button key={l} type="button" role="radio" aria-checked={look === l} className={look === l ? 'primary' : ''} onClick={() => { setLook(l); setLookState(l) }}>
              {l === 'playful' ? 'Playful' : 'Calm (for adults)'}
            </button>
          ))}
        </div>

        <div className="label">Sound &amp; vibration</div>
        <label className="toggle" htmlFor="fb-sound">
          <span>Move sounds</span>
          <input id="fb-sound" type="checkbox" checked={fb.sound} onChange={() => toggle('sound')} />
        </label>
        <label className="toggle" htmlFor="fb-haptics">
          <span>Vibration</span>
          <input id="fb-haptics" type="checkbox" checked={fb.haptics} onChange={() => toggle('haptics')} />
        </label>
        <label className="toggle" htmlFor="fb-autoread">
          <span>Read explanations aloud</span>
          <input id="fb-autoread" type="checkbox" checked={fb.autoRead} onChange={() => toggle('autoRead')} />
        </label>
        <p className="note">On an iPhone, sounds follow the silent switch, and vibration needs iOS 18 or newer.</p>

        {CLONE_VOICE ? (
          <>
        <div className="label">Read-aloud voice</div>
        <p className="note">
          Explanations are read in your own voice from the voice changer on your Mac. When the Mac is off, your phone's voice
          reads them instead.
        </p>
        <ol className="steps">
          <li>On the Mac: double-click <code>Chess-Voice.command</code> in the voice changer folder. It starts the voice changer and the tunnel together.</li>
          <li>Paste the <code>https://….trycloudflare.com</code> address here, or open the voice link the starter shows – it fills this in for you. The address changes every time the tunnel restarts.</li>
        </ol>

        <label htmlFor="voice-url">Voice server address</label>
        <input
          id="voice-url"
          type="url"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setSaved(false)
          }}
          placeholder="https://example.trycloudflare.com"
        />

        <label htmlFor="voice-name">Voice name</label>
        <input
          id="voice-name"
          type="text"
          value={voiceName}
          onChange={(e) => {
            setVoiceName(e.target.value)
            setSaved(false)
          }}
        />

        {rejected && <p className="bad" role="status">That link did not contain a voice changer address, so nothing was changed.</p>}
        <button type="button" className="primary wide" onClick={() => save()}>Save</button>
        {saved && check.kind === 'idle' && <p className="good" role="status">Saved. Without an address, your phone's voice reads aloud.</p>}
        {check.kind === 'checking' && <p className="note" role="status">Checking the connection …</p>}
        {check.kind === 'ok' && <p className="good" role="status">Saved. Your Mac voice is reachable.</p>}
        {check.kind === 'fail' && <p className="bad" role="status">Saved, but the Mac voice is not reachable. {check.why}</p>}

        <div className="label">Your voice on this phone</div>
        <div className="voice-store">
          <div className="goal-row">
            <span>Explanations saved in your voice</span>
            <span className="count">{clipCount ?? '…'} / {texts.length}</span>
          </div>
          <div className="bar"><span style={{ width: `${((clipCount ?? 0) / texts.length) * 100}%` }} /></div>
          {clipCount === texts.length ? (
            <p className="good">All explanations are in your voice – for everyone who opens the app, even when your Mac is off.</p>
          ) : saving === 'running' ? (
            <>
              <p className="note">Saving … keep this screen open. New sentences take 10–20 seconds each on the Mac.</p>
              <button type="button" onClick={() => (stopSaving.current = true)}>Pause</button>
            </>
          ) : (
            <>
              <p className="note">
                Saves every explanation once in your voice on this phone. Afterwards it reads in your voice without the Mac.
                Needs the Mac voice for the download.
              </p>
              <button type="button" className="primary wide" disabled={!url.trim()} onClick={saveVoice}>
                Save my voice on this phone
              </button>
              {saving === 'error' && <p className="bad">The Mac voice stopped answering. Check the Chess-Voice window on the Mac, then tap again – saved sentences are kept.</p>}
            </>
          )}
        </div>

          </>
        ) : (
          <>
            <div className="label">Read-aloud voice</div>
            <p className="note">Explanations are read by your phone's standard English voice.</p>
          </>
        )}
        <div className="label">Try it</div>
        <SpeakButton auto={false} text={TRY_IT} />
        <p className="note small">App version {__APP_VERSION__}</p>
        {CLONE_VOICE && <p className="note">The address is stored only on this device. The first sentence can take 10–20 seconds; repeated sentences play instantly.</p>}
      </div>

      <FreshStart />
    </div>
  )
}

// Play King of Chess again from the start – with a second tap to be sure
function FreshStart() {
  const [ask, setAsk] = useState(false)
  const [lines, setLines] = useState(false) // UX check 01.12.: nothing extra is wiped unless you tick it
  const start = async () => {
    restartKing()
    if (lines) await clearSrs()
    location.hash = '#/'
    location.reload()
  }
  return (
    <div className="form">
      <span className="label">King of Chess: start again</span>
      <p className="note">A fresh journey from Kannauj: the intro, every city, the bosses, chestnuts and titles start again. Your chess check and your reports from chess.com stay.</p>
      <label className="check-row" htmlFor="fresh-lines">
        <input id="fresh-lines" type="checkbox" checked={lines} onChange={(e) => setLines(e.target.checked)} /> Also learn every opening line again from the start
      </label>
      {ask ? (
        <>
          <p className="note"><b>Sure?</b> Your journey so far is gone after this.</p>
          <button type="button" className="wide danger" onClick={start}>Yes, start a fresh game</button>
          <button type="button" className="wide" onClick={() => setAsk(false)}>No, keep my journey</button>
        </>
      ) : (
        <button type="button" className="wide danger-soft" onClick={() => setAsk(true)}>Start a fresh game</button>
      )}
    </div>
  )
}
