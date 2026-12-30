/**
 * The web player.
 *
 * Same shell and the same track list the desktop player draws, but the two
 * things a browser can actually play: a licensed audio file through <audio>,
 * and a lesson through YouTube's own embedded player. Nothing is downloaded and
 * nothing is proxied, which is why there is no cookies picker here.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Track } from '@core/src/renderer/src/components/Player'
import { clockTime, count, humanDuration } from '@core/src/renderer/src/lib/format'
import { Num } from '@core/src/renderer/src/components/Num'
import { loadPositions, savePlaybackPosition } from '../api'
import { recordListenSeconds } from '@core/src/shared/stats'
import { dateKey } from '@core/src/shared/wird'
import { addLessonNote, deleteLessonNote, loadLessonNotes, type LessonNote } from '@core/src/shared/lesson-notes'

interface Props {
  track: Track
  queue: Track[]
  queueIndex: number
  cookiesFromBrowser: string | null
  volume?: number
  favored: boolean
  onToggleFavorite: () => void
  onSelectIndex: (index: number) => void
  onNext: () => void
  onPrev: () => void
  onCookiesChange: (browser: string | null) => Promise<void>
  onVolumeChange?: (volume: number) => void
  /** توقيت مدينة المستخدم: دقايق السماع بتتسجّل على يوم المدينة مش يوم الجهاز. */
  cityTimeZone?: string
  onClose: () => void
}

const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2]
/** نفس خيارات مؤقّت النوم في مشغّل سطح المكتب. */
const SLEEP_OPTIONS = [15, 30, 45, 60]

function embedUrl(track: Track): string {
  const origin = window.location.origin
  // playsinline keeps iOS from hijacking the page with the fullscreen player,
  // and autoplay only lands because the tap that started the lesson is still
  // the gesture. Without playsinline an iPhone shows a black box instead.
  const common = `autoplay=1&playsinline=1&rel=0&fs=1&enablejsapi=1&origin=${encodeURIComponent(origin)}`
  if (track.videoId.startsWith('live:')) {
    return `https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(track.videoId.slice(5))}&${common}`
  }
  if (track.playlistId || track.videoId.startsWith('pl:')) {
    const list = track.playlistId ?? track.videoId.slice(3)
    return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(list)}&${common}`
  }
  return `https://www.youtube.com/embed/${encodeURIComponent(track.videoId)}?${common}`
}

function resumeSeconds(videoId: string): number {
  const found = loadPositions().find((position) => position.videoId === videoId)
  return found?.seconds && found.seconds > 5 ? found.seconds : 0
}

/**
 * بعض مصادر الصوت بتبدّل عنوانها. الكتالوج في الكور ومش بتاعنا، فالتصحيح
 * بيحصل هنا عند التشغيل نفسه: أحمد كاسب كان على إصدار audio-kaseb على GitHub
 * (اتشال لأن شروط way2quran بتمنع إعادة الاستضافة)، فملفاته دلوقتي بتتبث من
 * استضافة way2quran بأرقام السور من غير تصفير: 099.mp3 → 99.mp3.
 */
const KASEB_RELEASE = 'https://github.com/ahmed-el5hatib/sabil-app/releases/download/audio-kaseb/'
const KASEB_STREAM = 'https://media.way2quran.com/ahmed-kaseb/hafs-an-asim/'

export function streamUrl(url: string | null | undefined): string | null {
  if (!url) return null
  if (url.startsWith(KASEB_RELEASE)) {
    const sura = Number(url.slice(KASEB_RELEASE.length).replace(/\.mp3$/i, ''))
    // أسماء ملفاتهم بتلات أرقام: 001.mp3 … 114.mp3 — ما عدا سورة ٩٩، المخزّنة
    // عندهم من غير تصفير (099.mp3 مش موجودة، 99.mp3 موجودة). ده شذوذ في
    // الاستضافة نفسها، متأكد منه بفحص كل الـ١١٤ ملف.
    if (Number.isFinite(sura) && sura > 0) {
      const name = sura === 99 ? '99' : String(sura).padStart(3, '0')
      return `${KASEB_STREAM}${name}.mp3`
    }
  }
  return url
}

/** الاسم البديل لنفس الملف (مصفّر ↔ غير مصفّر) لو الأول 404. */
export function altStreamUrl(original: string | null | undefined, current: string): string | null {
  if (!original?.startsWith(KASEB_RELEASE)) return null
  if (!current.startsWith(KASEB_STREAM)) return null
  const name = current.slice(KASEB_STREAM.length).replace(/\.mp3$/i, '')
  if (!/^\d+$/.test(name)) return null
  const n = Number(name)
  const other = name.length === 3 ? String(n) : String(n).padStart(3, '0')
  return `${KASEB_STREAM}${other}.mp3`
}

export default function WebPlayer({
  track,
  queue,
  queueIndex,
  volume = 0.8,
  favored,
  onToggleFavorite,
  onSelectIndex,
  onNext,
  onPrev,
  onVolumeChange,
  cityTimeZone,
  onClose
}: Props): React.JSX.Element {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  // زمن السماع الفعلي لخريطة النشاط: نفس اللي مشغّل سطح المكتب بيسجّله (١٥ ثانية
  // كل تيك، على يوم المدينة)، في نفس مفتاح التخزين اللي الكور بيقرأ منه.
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => recordListenSeconds(dateKey(new Date(), cityTimeZone), 15), 15_000)
    return () => window.clearInterval(timer)
  }, [playing, cityTimeZone])
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState<number | null>(track.durationSeconds ?? null)
  const [rate, setRate] = useState(1)
  const [muted, setMuted] = useState(false)
  const [showQueue, setShowQueue] = useState(false)
  // «فوائدي»: ملاحظة عند الثانية اللي هو واقف عليها، في نفس مخزن سطح المكتب
  // (sabil.lesson-notes.v1)، عشان تظهر في النسختين.
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null)
  const [sleepAt, setSleepAt] = useState<number | null>(null)
  const [showNotes, setShowNotes] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [noteSeconds, setNoteSeconds] = useState(0)
  const [notes, setNotes] = useState<LessonNote[]>(() => loadLessonNotes().filter((n) => n.videoId === track.videoId))
  const [error, setError] = useState<string | null>(null)

  const isAudio = Boolean(track.audioUrl) && !track.videoId.startsWith('live:')

  // مؤقّت النوم: بيقفل الصوت (مش التطبيق) لما الوقت يخلص، زي سطح المكتب.
  useEffect(() => {
    if (!sleepAt) return
    const id = window.setInterval(() => {
      if (Date.now() < sleepAt) return
      setSleepAt(null)
      setSleepMinutes(null)
      if (isAudio) {
        audioRef.current?.pause()
      } else {
        // الإيمبيد بيتوقف بأمر postMessage لأننا مش بنملك مشغّله.
        const frame = document.querySelector<HTMLIFrameElement>('.player-webview')
        frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*')
      }
      setPlaying(false)
    }, 1000)
    return () => window.clearInterval(id)
  }, [sleepAt, isAudio])

  const hasPrev = queueIndex > 0
  const hasNext = queueIndex < queue.length - 1
  const queueLabel = useMemo(() => (queue.length > 1 ? `قائمة ${queue.length}` : null), [queue.length])

  useEffect(() => {
    setNotes(loadLessonNotes().filter((n) => n.videoId === track.videoId))
    setNoteDraft('')
    setNoteSeconds(0)
    setShowNotes(false)
  }, [track.videoId])

  useEffect(() => {
    setError(null)
    setPosition(0)
    setPlaying(false)
    setDuration(track.durationSeconds ?? null)
    if (!isAudio) return
    const element = audioRef.current
    if (!element) return
    const start = track.startSeconds && track.startSeconds > 3 ? track.startSeconds : resumeSeconds(track.videoId)
    element.currentTime = start > 0 && (!element.duration || start < element.duration - 5) ? start : 0
    element.volume = muted ? 0 : volume
    element.playbackRate = rate
    void element.play().then(
      () => setPlaying(true),
      () => setPlaying(false)
    )
  }, [track.videoId, isAudio, track.startSeconds, track.durationSeconds])

  useEffect(() => {
    const element = audioRef.current
    if (element) element.volume = muted ? 0 : volume
  }, [volume, muted])

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = rate
  }, [rate])

  // Remember where he stopped, the same way the desktop player does.
  useEffect(() => {
    if (!isAudio) return
    const id = window.setInterval(() => {
      const element = audioRef.current
      if (!element || element.paused) return
      if (element.currentTime < 5) return
      savePlaybackPosition({
        videoId: track.videoId,
        title: track.title,
        channel: track.channel ?? null,
        seconds: Math.floor(element.currentTime),
        durationSeconds: element.duration && Number.isFinite(element.duration) ? Math.floor(element.duration) : null,
        at: Date.now()
      })
    }, 10_000)
    return () => window.clearInterval(id)
  }, [isAudio, track.videoId, track.title, track.channel])

  const togglePlay = useCallback(() => {
    const element = audioRef.current
    if (!element) return
    if (element.paused) void element.play().then(() => setPlaying(true), () => setPlaying(false))
    else {
      element.pause()
      setPlaying(false)
    }
  }, [])

  const skip = useCallback((seconds: number) => {
    const element = audioRef.current
    if (!element) return
    element.currentTime = Math.max(0, Math.min((element.duration || Number.MAX_SAFE_INTEGER) - 1, element.currentTime + seconds))
  }, [])

  // Lock screen, headphones and the phone's own player: the lesson's name and
  // the same buttons, so he never has to come back to the browser to pause or
  // go to the next episode.
  useEffect(() => {
    const session = navigator.mediaSession
    if (!session) return
    // A YouTube lesson plays inside the embed's own player, which brings its own
    // lock-screen controls; claiming them here would show a paused bar with no
    // audio behind it.
    if (!isAudio) {
      try {
        session.metadata = null
        session.playbackState = 'none'
      } catch {
        // ignore
      }
      return
    }
    const art = /^[A-Za-z0-9_-]{11}$/.test(track.videoId)
      ? `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`
      : `${import.meta.env.BASE_URL}icons/icon-512.png`
    try {
      session.metadata = new MediaMetadata({
        title: track.title,
        artist: track.channel ?? 'سبيل',
        album: 'سبيل',
        artwork: [{ src: art, sizes: '512x512', type: 'image/jpeg' }]
      })
    } catch {
      // Older browsers: no metadata, the buttons below still work.
    }
    const element = audioRef.current
    const handlers: Array<[MediaSessionAction, ((details: MediaSessionActionDetails) => void) | null]> = [
      ['play', () => void element?.play().then(() => setPlaying(true), () => undefined)],
      ['pause', () => {
        element?.pause()
        setPlaying(false)
      }],
      ['seekbackward', (details) => skip(-(details.seekOffset ?? 15))],
      ['seekforward', (details) => skip(details.seekOffset ?? 15)],
      ['seekto', (details) => {
        if (element && typeof details.seekTime === 'number') element.currentTime = details.seekTime
      }],
      ['previoustrack', hasPrev ? () => onPrev() : null],
      ['nexttrack', hasNext ? () => onNext() : null]
    ]
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler)
      } catch {
        // An action this browser does not support.
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null)
        } catch {
          // ignore
        }
      }
    }
  }, [isAudio, track.videoId, track.title, track.channel, hasPrev, hasNext, onNext, onPrev, skip])

  useEffect(() => {
    if (navigator.mediaSession) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'
  }, [playing])

  useEffect(() => {
    const session = navigator.mediaSession
    if (!session || typeof session.setPositionState !== 'function') return
    if (!duration || duration <= 0) return
    try {
      session.setPositionState({ duration, position: Math.min(position, duration), playbackRate: rate })
    } catch {
      // Position state is best-effort.
    }
  }, [position, duration, rate])

  const onSeek = useCallback((value: number) => {
    const element = audioRef.current
    if (!element || !Number.isFinite(element.duration)) return
    element.currentTime = (value / 100) * element.duration
    setPosition(element.currentTime)
  }, [])

  // A keyboard where there is no player hardware: K plays and pauses, J and L
  // step fifteen seconds the same way the two buttons do. Typing in a box is
  // left alone.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      const key = event.key.toLowerCase()
      if (key === 'k') {
        event.preventDefault()
        togglePlay()
      } else if (key === 'j') {
        event.preventDefault()
        skip(-15)
      } else if (key === 'l') {
        event.preventDefault()
        skip(15)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay, skip])

  const progress = duration && duration > 0 ? Math.min(100, (position / duration) * 100) : 0

  return (
    <section className="player-shell" aria-label="المشغل">
      {showNotes ? (
        <div className="player-queue-drawer" role="region" aria-label="ملاحظات الدرس">
          <div className="player-queue-head">
            <span className="card-title" style={{ margin: 0, fontSize: 16 }}>
              فوائدي من الدرس
            </span>
            <button type="button" className="icon-button" onClick={() => setShowNotes(false)} title="اقفل الملاحظات">
              ✕
            </button>
          </div>
          <div className="player-note-form">
            <span className="muted small">عند {clockTime(noteSeconds)}</span>
            <textarea
              className="player-note-input"
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              placeholder="اكتب الفايدة هنا…"
              rows={2}
              aria-label="نص الملاحظة"
            />
            <button
              type="button"
              className="ghost-button"
              disabled={!noteDraft.trim()}
              onClick={() => {
                const list = addLessonNote({
                  videoId: track.videoId,
                  playlistId: track.playlistId ?? null,
                  audioUrl: track.audioUrl ?? null,
                  title: track.title,
                  channel: track.channel ?? null,
                  seconds: noteSeconds,
                  text: noteDraft
                })
                setNotes(list.filter((n) => n.videoId === track.videoId))
                setNoteDraft('')
              }}
            >
              احفظ الفايدة
            </button>
          </div>
          {notes.length === 0 ? (
            <p className="muted small" style={{ padding: '4px 14px 12px' }}>
              لسه مفيش ملاحظات على الدرس ده.
            </p>
          ) : (
            <ul className="player-queue-list">
              {notes.map((note) => (
                <li key={note.id}>
                  <div className="player-note-row">
                    <button
                      type="button"
                      className="player-queue-item"
                      onClick={() => {
                        if (!isAudio) return
                        const element = audioRef.current
                        if (element) {
                          element.currentTime = note.seconds
                          void element.play().catch(() => undefined)
                        }
                      }}
                      title={isAudio ? `ارجع لـ ${clockTime(note.seconds)}` : undefined}
                    >
                      <Num>{clockTime(note.seconds)}</Num>
                      <span className="player-queue-text">
                        <span className="player-queue-title">{note.text}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      title="امسح الملاحظة"
                      onClick={() => {
                        const list = deleteLessonNote(note.id)
                        setNotes(list.filter((n) => n.videoId === track.videoId))
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {showQueue ? (
        <div className="player-queue-drawer" role="region" aria-label="قائمة التشغيل الحالية">
          <div className="player-queue-head">
            <span className="card-title" style={{ margin: 0, fontSize: 16 }}>
              قائمة التشغيل
            </span>
            <button type="button" className="icon-button" onClick={() => setShowQueue(false)} title="اقفل القائمة">
              ✕
            </button>
          </div>
          <ul className="player-queue-list">
            {queue.map((item, idx) => (
              <li key={`${item.videoId}-${idx}`} className={idx === queueIndex ? 'active' : ''}>
                <button
                  type="button"
                  className="player-queue-item"
                  onClick={() => {
                    onSelectIndex(idx)
                    setShowQueue(false)
                  }}
                >
                  <Num>{idx + 1}</Num>
                  <span className="player-queue-text">
                    <span className="player-queue-title">{item.title}</span>
                    {item.channel ? <span className="muted small">{item.channel}</span> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {isAudio ? (
        <audio
            ref={audioRef}
            className="player-media"
            src={streamUrl(track.audioUrl) ?? undefined}
            preload="metadata"
            playsInline
            onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
            onLoadedMetadata={(event) => {
              const value = event.currentTarget.duration
              if (Number.isFinite(value)) setDuration(Math.floor(value))
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              if (hasNext) onNext()
              else setPlaying(false)
            }}
            onError={(event) => {
              // لو الاسم بالتصفير مش موجود، جرّب من غيره مرة واحدة قبل ما نستسلم.
              const media = event.currentTarget
              const alternate = altStreamUrl(track.audioUrl, media.currentSrc || media.src)
              if (alternate && media.dataset.retried !== '1') {
                media.dataset.retried = '1'
                media.src = alternate
                void media.play().catch(() => undefined)
                return
              }
              setError('الصوت ده مش راضي يشتغل. جرّب مصدر تاني أو تلاوة تانية.')
              setPlaying(false)
            }}
          />
      ) : (
        <div className="player-stage open">
          <div className="player-webview-wrap">
            <iframe
              key={track.videoId}
              className="player-webview"
              src={embedUrl(track)}
              title={track.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </div>
      )}
      {error ? (
        <div className="player-remedy" role="alert">
          <span className="player-error-msg">{error}</span>
        </div>
      ) : null}

      <div className="player-bar-global">
        {track.videoId.startsWith('live:') ? (
          <div className="player-live-row">
            <span className="player-live-dot" aria-hidden="true" />
            <span className="muted small">بث مباشر — مفيش تقديم ولا تأخير</span>
          </div>
        ) : (
          <div className="player-seek">
            <span className="player-time">
              <Num>{clockTime(position)}</Num>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={0.1}
              value={progress}
              onChange={(event) => onSeek(Number(event.target.value))}
              disabled={!isAudio}
              aria-label="موضع التشغيل"
              className="player-seek-slider"
            />
            <span className="player-time player-remaining">
              {duration ? <Num>{humanDuration(Math.max(0, duration - position))}</Num> : '—'}
            </span>
          </div>
        )}

        <div className="player-bottom-row">
          <div className="player-info">
            <div className="player-text">
              <div className="player-title" title={track.title}>
                {track.title}
              </div>
              <div className="player-sub">
                {track.channel ?? 'سبيل'}
                {queueLabel ? <span className="muted small"> · {queueLabel}</span> : null}
                {!isAudio ? <span className="player-badge">يوتيوب</span> : null}
              </div>
            </div>
          </div>

          <div className="player-controls">
            <button type="button" className="icon-button" disabled={!hasPrev} onClick={onPrev} title="اللي قبله">
              ⏮
            </button>
            {isAudio ? (
              <>
                <button type="button" className="icon-button" onClick={() => skip(-15)} title="ارجع ١٥ ثانية">
                  ⏪
                </button>
                <button type="button" className="play-button" onClick={togglePlay} title={playing ? 'وقف' : 'شغّل'}>
                  {playing ? '⏸' : '▶'}
                </button>
                <button type="button" className="icon-button" onClick={() => skip(15)} title="قدّم ١٥ ثانية">
                  ⏩
                </button>
              </>
            ) : null}
            <button type="button" className="icon-button" disabled={!hasNext} onClick={onNext} title="اللي بعده">
              ⏭
            </button>
            <button
              type="button"
              className={`icon-button${showNotes ? ' active-gold' : ''}`}
              onClick={() => {
                // اللحظة اللي هيقف عندها: الموضع الحالي، أو اللي كان واقف عليه.
                setNoteSeconds(Math.max(0, Math.floor(position || 0)))
                setShowNotes((open) => !open)
                setShowQueue(false)
              }}
              title="فوائدي من الدرس"
              aria-label="فوائدي من الدرس"
            >
              ✎
            </button>
            <button
              type="button"
              className={`icon-button${favored ? ' active-gold' : ''}`}
              onClick={onToggleFavorite}
              title="ضيفه للمفضلة"
            >
              ★
            </button>
            {isAudio ? (
              <>
                <div className="player-volume" role="group" aria-label="مستوى الصوت">
                  <button
                    type="button"
                    className={`icon-button${muted || volume === 0 ? ' active-gold' : ''}`}
                    onClick={() => setMuted((value) => !value)}
                    title="الصوت"
                  >
                    {muted || volume === 0 ? '🔇' : '🔊'}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(event) => {
                      const next = Number(event.target.value)
                      setMuted(false)
                      onVolumeChange?.(next)
                    }}
                    className="player-volume-slider"
                    aria-label="مستوى الصوت"
                  />
                </div>
                <select
                  className="player-select"
                  value={sleepMinutes ? String(sleepMinutes) : 'off'}
                  onChange={(event) => {
                    const val = event.target.value
                    if (val === 'off') {
                      setSleepMinutes(null)
                      setSleepAt(null)
                    } else {
                      const minutes = Number(val)
                      setSleepMinutes(minutes)
                      setSleepAt(Date.now() + minutes * 60_000)
                    }
                  }}
                  aria-label="مؤقت النوم"
                  title="مؤقت النوم"
                >
                  <option value="off">مؤقت النوم: مقفول</option>
                  {SLEEP_OPTIONS.map((minutes) => (
                    <option key={minutes} value={String(minutes)}>
                      {count(minutes, true)} دقيقة
                    </option>
                  ))}
                </select>
                <select
                  className="player-select"
                  value={String(rate)}
                  onChange={(event) => setRate(Number(event.target.value))}
                  title="سرعة التشغيل"
                >
                  {RATES.map((value) => (
                    <option key={value} value={value}>
                      {value === 1 ? 'عادي' : `${value}×`}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
            {queue.length > 1 ? (
              <button
                type="button"
                className={`icon-button${showQueue ? ' active-gold' : ''}`}
                onClick={() => setShowQueue((open) => !open)}
                title="قائمة التشغيل"
              >
                ☰
              </button>
            ) : null}
            <button type="button" className="icon-button" onClick={onClose} title="اقفل المشغل">
              ✕
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
