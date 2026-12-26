/**
 * «كمّل من حيث وقفت».
 *
 * The player remembers the second inside an episode (api.loadPositions), but
 * which episode you were on lived only in React state. A reload, a tab the
 * phone dropped in the background, or the PWA swapping itself for a new build
 * left you on a blank player with no way back to the lesson you were in the
 * middle of. So the last lesson is written down the moment it starts, and the
 * next visit offers it back.
 *
 * It never plays on its own: a page that starts talking is rude, and the
 * browser would block a YouTube embed without a tap anyway. One tap resumes at
 * the saved second.
 */
import type { Track } from '@core/src/renderer/src/components/Player'

const KEY = 'sabil.web.lastTrack.v1'
/** A lesson from six months ago is not "where you left off". */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

export interface SavedTrack {
  track: Track
  at: number
}

export function rememberTrack(track: Track): void {
  // A live stream has no position to come back to.
  if (track.videoId.startsWith('live:') || track.videoId.startsWith('pl:')) return
  try {
    const payload: SavedTrack = { track, at: Date.now() }
    window.localStorage.setItem(KEY, JSON.stringify(payload))
  } catch {
    // Private mode: the strip simply does not appear next time.
  }
}

export function loadRememberedTrack(): SavedTrack | null {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as SavedTrack
    if (!saved?.track?.videoId || !saved.track.title) return null
    if (!Number.isFinite(saved.at) || Date.now() - saved.at > MAX_AGE_MS) return null
    return saved
  } catch {
    return null
  }
}

export function forgetTrack(): void {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}

export default function ResumeBar({
  saved,
  onResume,
  onDismiss
}: {
  saved: SavedTrack
  onResume: () => void
  onDismiss: () => void
}): React.JSX.Element {
  return (
    <div className="resume-bar" role="status">
      <span className="resume-bar-text">
        كمّل «{saved.track.title}»
        {saved.track.channel ? <em> — {saved.track.channel}</em> : null}
      </span>
      <button type="button" className="resume-action" onClick={onResume}>
        شغّل
      </button>
      <button type="button" className="resume-close" onClick={onDismiss} aria-label="إخفاء">
        ×
      </button>
    </div>
  )
}
