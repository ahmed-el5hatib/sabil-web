/**
 * A sheikh's own page: /podcast/<sheikh>.
 *
 * The desktop build opens the episodes beside the list, inside the same screen.
 * On the web he asked for a page of his own — one he can send to someone, that
 * survives a reload, and that the back button walks out of. The screen itself is
 * still the shared Lessons component; only the list and the tab chrome are
 * hidden, so the episodes and their controls are the same ones as always.
 */
import { useEffect, useMemo, useState } from 'react'
import type { PlaylistItem } from '@core/src/shared/playlists'
import { buildDirectory, personKey, type DirectoryPerson } from '@core/src/shared/directory'
import type { AppState, Channel, SeriesEntry, Settings, ToolState } from '@core/src/shared/types'
import Lessons from '@core/src/renderer/src/components/Lessons'
import { Num } from '@core/src/renderer/src/components/Num'
import type { Track } from '@core/src/renderer/src/components/Player'
import { copyToClipboard } from './storage'

interface Props {
  slug: string
  channels: Channel[]
  settings: Settings
  tools: ToolState
  favIds: Set<string>
  onToggleFavorite: (item: PlaylistItem) => void
  onChannels: (channels: AppState['channels']) => void
  onSettings: (patch: Partial<Settings>) => Promise<void>
  onOpenSettings: () => void
  onPlay: (track: Track) => void
  onPlayQueue?: (tracks: Track[], at?: number) => void
  onBack: () => void
  onName: (name: string | null) => void
}

export default function SheikhPage({
  slug,
  channels,
  onBack,
  onName,
  ...rest
}: Props): React.JSX.Element {
  const [series, setSeries] = useState<SeriesEntry[]>([])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    void window.sabil
      .series()
      .then((data) =>
        setSeries(((data as { series?: SeriesEntry[] })?.series ?? []).filter((s) => Boolean(s.playlistId || s.rssUrl || s.archiveId)))
      )
      .catch(() => undefined)
  }, [])

  const person = useMemo<DirectoryPerson | null>(() => {
    const teaching = channels.filter((entry) => (entry.kind ?? 'lesson') === 'lesson')
    const directory = buildDirectory(teaching, series)
    return [...directory.people, ...directory.podcasts].find((p) => p.key === slug || personKey(p.name) === slug) ?? null
  }, [channels, series, slug])

  useEffect(() => {
    onName(person?.name ?? null)
  }, [person?.name, onName])

  return (
    <div className="sheikh-route">
      {/* عنوان الصفحة. عنوان الكور مخفي هنا (display:none) فالصفحة كانت من غير
          h1 خالص: قارئ الشاشة والجوجل مكانوش عارفين اسم الشيخ. */}
      <h1 className="sr-only">{person?.name ?? 'بودكاست'}</h1>
      <div className="sheikh-bar">
        <button
          type="button"
          className="ghost-button small sheikh-share"
          onClick={() => {
            void copyToClipboard(window.location.href).then((ok) => {
              if (!ok) return
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1800)
            })
          }}
        >
          {copied ? 'اتنسخ ✓' : 'انسخ اللينك'}
        </button>
        <button type="button" className="ghost-button small sheikh-back" onClick={onBack}>
          → القايمة
        </button>
        <div className="sheikh-bar-text">
          <strong>{person?.name ?? 'بودكاست'}</strong>
          {person ? (
            <span className="muted small">
              <Num>{person.sources.length}</Num> مصدر
              {person.episodes ? (
                <>
                  {' · '}
                  <Num>{person.episodes}</Num> حلقة
                </>
              ) : null}
            </span>
          ) : null}
        </div>
      </div>

      {person ? (
        <Lessons
          key={person.key}
          {...rest}
          channels={channels}
          focusChannel={person.sources[0]?.channel.id ?? null}
        />
      ) : (
        <div className="pad">
          <p className="muted">مفيش شيخ أو بودكاست بالاسم ده عندنا.</p>
          <button type="button" className="ghost-button small" onClick={onBack}>
            ارجع للقايمة
          </button>
        </div>
      )}
    </div>
  )
}
