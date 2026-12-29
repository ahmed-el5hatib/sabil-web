/**
 * سبيل على الويب: the desktop shell, the same tabs, the same screens.
 *
 * Every screen below is the shared component from the single-source core, so
 * the mushaf, the library, صلاتي, the khatma and the rest are not a web
 * re-implementation: they are the app. What is different is only what a browser
 * forces — no adhan with the page closed, no background audio, and a YouTube
 * player instead of a downloaded file.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { PlaylistItem } from '@core/src/shared/playlists'
import type { AdhkarCategory, AppState, DuaCategory, PlaybackPosition, Settings, WirdDay } from '@core/src/shared/types'
import { cityTimeZoneFor } from '@core/src/shared/prayer'
import { arabicError } from '@core/src/renderer/src/lib/format'
import Adhkari from '@core/src/renderer/src/components/Adhkari'
import Duas from '@core/src/renderer/src/components/Duas'
import ErrorBoundary from '@core/src/renderer/src/components/ErrorBoundary'
import Home from '@core/src/renderer/src/components/Home'
import Ibtihalat from '@core/src/renderer/src/components/Ibtihalat'
import KhatmaScreen from '@core/src/renderer/src/components/Khatma'
import Landing from '@core/src/renderer/src/components/Landing'
import Lessons from '@core/src/renderer/src/components/Lessons'
import Library from '@core/src/renderer/src/components/Library'
import Logo from '@core/src/renderer/src/components/Logo'
import Mushaf from '@core/src/renderer/src/components/Mushaf'
import { Ltr } from '@core/src/renderer/src/components/Num'
import type { Track } from '@core/src/renderer/src/components/Player'
import Playlists from '@core/src/renderer/src/components/Playlists'
import Radio from '@core/src/renderer/src/components/Radio'
import Salati from '@core/src/renderer/src/components/Salati'
import Search from '@core/src/renderer/src/components/Search'
import SettingsPanel from '@core/src/renderer/src/components/Settings'
import ShareCard from '@core/src/renderer/src/components/ShareCard'
import Sources from '@core/src/renderer/src/components/Sources'
import Tilawat from '@core/src/renderer/src/components/Tilawat'
import InstallBar from './InstallBar'
import ResumeBar, { forgetTrack, loadRememberedTrack, rememberTrack, type SavedTrack } from './ResumeBar'
import SheikhPage from './SheikhPage'
import { TABS, readRoute, urlFor, type Route, type Tab } from './routes'
import { copyToClipboard } from './storage'
import { personKey } from '@core/src/shared/directory'
import WebPlayer from './player/WebPlayer'
import { startServiceWorker } from './pwa'
import { installAudioUnlock } from './audio-unlock'
import { loadPositions } from './api'
import { mountLibraryScroll } from './library-scroll'
import { mountPlayerSpace } from './player-space'
import { mountDialogA11y } from './dialog-a11y'
import { mountKassabCredit } from './kassab-credit'

export default function App(): React.JSX.Element {
  const [state, setState] = useState<AppState | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)
  const [wird, setWird] = useState<WirdDay | null>(null)
  const [duas, setDuas] = useState<DuaCategory[]>([])
  const [adhkar, setAdhkar] = useState<AdhkarCategory[]>([])
  const [favorites, setFavorites] = useState<PlaylistItem[]>([])
  const [route, setRouteState] = useState<Route>(readRoute)
  const tab = route.tab
  const sheikh = route.sheikh
  const [sheikhName, setSheikhName] = useState<string | null>(null)
  const [pageCopied, setPageCopied] = useState(false)
  useEffect(() => {
    mountLibraryScroll()
    const stopPlayerSpace = mountPlayerSpace()
    const stopDialogA11y = mountDialogA11y()
    const stopKassabCredit = mountKassabCredit()
    return () => {
      stopPlayerSpace()
      stopDialogA11y()
      stopKassabCredit()
    }
  }, [])

  // The narrow-screen drawer: closed until he taps the menu button.
  const [drawer, setDrawer] = useState<boolean>(
    () => new URLSearchParams(window.location.search).get('drawer') === '1'
  )

  // Every screen is a real path, so a link can be sent to someone, a reload
  // lands where he was, and the browser's back button walks the app instead of
  // leaving it.
  const navigate = useCallback((next: Tab, opts: { sheikh?: string | null; sub?: string | null } = {}) => {
    const url = urlFor(next, opts)
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.pushState(null, '', url)
    setRouteState(readRoute())
    setDrawer(false)
  }, [])

  useEffect(() => {
    const onPop = (): void => setRouteState(readRoute())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // عنوان التاب، ومعاينة اللينك لما يبعته لحد على واتساب: لازم يقول اسم
  // الشاشة اللي هو فيها مش اسم التطبيق بس.
  useEffect(() => {
    const label = sheikh ? (sheikhName ?? 'بودكاست') : (TABS.find((item) => item.id === tab)?.label ?? '')
    document.title = label ? `${label} — سبيل` : 'سبيل — ورد ودروس'
  }, [tab, sheikh, sheikhName])

  const [queue, setQueue] = useState<Track[]>([])
  const [queueIndex, setQueueIndex] = useState(0)
  // الدرس اللي كان شغال قبل الريلوود/قفل التاب، لو لسه قريب (٣٠ يوم).
  const [remembered, setRemembered] = useState<SavedTrack | null>(() => loadRememberedTrack())
  const [recent, setRecent] = useState<PlaybackPosition[]>([])
  const [sharing, setSharing] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  // A new build deployed while he is reading: offer the reload, never force it.
  const [updateReady, setUpdateReady] = useState(false)
  const [focusChannel, setFocusChannel] = useState<string | null>(null)
  const [focusDuaCategory, setFocusDuaCategory] = useState<string | null>(null)
  const [startPage, setStartPage] = useState<number | null>(null)
  const [salatiSubTab, setSalatiSubTab] = useState<'tracker' | 'qibla' | 'report' | 'adhan' | undefined>(() => {
    // A link like ?tab=salati&sub=report opens the report itself, the way the
    // phone build's deep links do, instead of dropping onto the tracker.
    const sub = readRoute().sub
    return sub === 'tracker' || sub === 'qibla' || sub === 'report' || sub === 'adhan' ? sub : undefined
  })
  const [adhkarCategory, setAdhkarCategory] = useState<string | null>(null)

  useEffect(() => {
    const sub = route.sub
    if (route.tab !== 'salati') return
    if (sub === 'tracker' || sub === 'qibla' || sub === 'report' || sub === 'adhan') setSalatiSubTab(sub)
  }, [route.tab, route.sub])

  const loadBoot = useCallback(async () => {
    setBootError(null)
    try {
      const [next, day, categories, adhkarCats, places, favs] = await Promise.all([
        window.sabil.state(),
        window.sabil.wird(),
        window.sabil.duas(),
        window.sabil.adhkar(),
        window.sabil.positions(),
        window.sabil.favorites() as Promise<PlaylistItem[]>
      ])
      setState(next)
      setWird(day)
      setDuas(categories)
      setAdhkar(adhkarCats ?? [])
      setRecent(places)
      setFavorites(favs ?? [])
    } catch (err) {
      setBootError(arabicError(String(err)))
    }
  }, [])

  useEffect(() => {
    void loadBoot()
  }, [loadBoot])

  useEffect(() => startServiceWorker(() => setUpdateReady(true)), [])
  useEffect(() => installAudioUnlock(), [])

  // Theme follows the setting, live, exactly like the desktop window.
  useEffect(() => {
    const theme = state?.settings.theme ?? 'cream'
    if (theme === 'system') document.documentElement.removeAttribute('data-theme')
    else document.documentElement.setAttribute('data-theme', theme)
  }, [state?.settings.theme])

  // The browser's own back button steps through the app instead of leaving it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setDrawer(false)
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((open) => !open)
        return
      }
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && /^[1-9]$/.test(event.key)) {
        const idx = Number(event.key) - 1
        if (TABS[idx]) {
          event.preventDefault()
          navigate(TABS[idx].id)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  // Tapping a sheikh opens his page instead of only moving the highlight: the
  // shared Lessons component has no callback for it, so the tap is caught here
  // and turned into the route his name stands for.
  const onLessonsClick = useCallback(
    (event: React.MouseEvent) => {
      const row = (event.target as HTMLElement).closest('.directory-col .channel')
      if (!row) return
      const name = row.querySelector('.channel-name')?.textContent?.trim()
      if (!name) return
      const slug = personKey(name)
      if (!slug) return
      event.preventDefault()
      event.stopPropagation()
      navigate('lessons', { sheikh: slug })
    },
    [navigate]
  )

  // The mushaf keeps its own page; the address bar does not. So the link is
  // built from the page it last opened, which is what «لينك الصفحة» copies.
  const copyMushafLink = useCallback(() => {
    let page = 1
    try {
      const stored = JSON.parse(window.localStorage.getItem('sabil.mushaf') ?? '{}') as { lastPage?: number }
      if (typeof stored.lastPage === 'number' && stored.lastPage >= 1) page = Math.round(stored.lastPage)
    } catch {
      // A corrupt entry just means the first page.
    }
    void copyToClipboard(`${window.location.origin}${urlFor('mushaf', { page })}`).then((ok) => {
      if (!ok) return
      setPageCopied(true)
      window.setTimeout(() => setPageCopied(false), 1800)
    })
  }, [])

  const patchSettings = useCallback(async (patch: Partial<Settings>) => {
    const next = await window.sabil.updateSettings(patch)
    setState((prev) => (prev ? { ...prev, settings: next } : prev))
  }, [])

  const setChannels = useCallback((channels: AppState['channels']) => {
    setState((prev) => (prev ? { ...prev, channels } : prev))
  }, [])

  const refreshRecent = useCallback(() => {
    void window.sabil
      .positions()
      .then(setRecent)
      .catch(() => undefined)
  }, [])

  const playQueue = useCallback(
    (tracks: Track[], at = 0) => {
      if (tracks.length === 0) return
      // قوايم القنوات بتشغّل من هنا مش من play()، فلولا السطرين دول الدرس اللي
      // بيتسمع من قايمة قناة ما بيتحفظش، والشريط ما يرجعش بعد الريلوود.
      const first = tracks[Math.max(0, Math.min(at, tracks.length - 1))]
      if (first) rememberTrack(first)
      setRemembered(null)
      setQueue(tracks)
      setQueueIndex(Math.max(0, Math.min(at, tracks.length - 1)))
      window.setTimeout(refreshRecent, 3000)
    },
    [refreshRecent]
  )

  const play = useCallback(
    (next: Track) => {
      rememberTrack(next)
      setRemembered(null)
      setQueue((prev) => {
        const existingIndex = prev.findIndex((item) => item.videoId === next.videoId)
        if (existingIndex !== -1) {
          setQueueIndex(existingIndex)
          return prev
        }
        setQueueIndex(0)
        return [next, ...prev]
      })
      window.setTimeout(refreshRecent, 3000)
    },
    [refreshRecent]
  )

  const nextTrack = useCallback(() => {
    setQueueIndex((idx) => (idx + 1 < queue.length ? idx + 1 : idx))
  }, [queue.length])

  const prevTrack = useCallback(() => {
    setQueueIndex((idx) => (idx > 0 ? idx - 1 : 0))
  }, [])

  const favIds = useMemo(() => new Set(favorites.map((item) => item.videoId)), [favorites])

  const toggleFavorite = useCallback(async (item: PlaylistItem) => {
    try {
      const res = (await window.sabil.favoriteToggle(item)) as { favorites: PlaylistItem[] }
      setFavorites(res.favorites ?? [])
    } catch {
      // ignore
    }
  }, [])

  const track = queue[queueIndex] ?? null

  if (bootError) {
    return (
      <div className="boot">
        <div className="card" style={{ maxWidth: 420, textAlign: 'center' }}>
          <Logo size={56} />
          <h1 className="card-title" style={{ marginTop: 14 }}>
            مش قادرين نفتح سبيل دلوقتي
          </h1>
          <p className="muted small">{bootError}</p>
          <button type="button" className="primary small" style={{ marginTop: 14 }} onClick={() => void loadBoot()}>
            جرّب تاني
          </button>
        </div>
      </div>
    )
  }

  if (!state) {
    return (
      <div className="boot">
        <Logo size={64} />
      </div>
    )
  }

  const currentLabel = sheikh ? (sheikhName ?? 'بودكاست') : (TABS.find((item) => item.id === tab)?.label ?? 'سبيل')

  return (
    <div className={`app${drawer ? ' drawer-open' : ''}`}>
      {/* قارئ الشاشة: إعلان الشاشة اللي اتفتحت، مرة واحدة، بهدوء. */}
      <div className="sr-only" role="status" aria-live="polite">
        {currentLabel}
      </div>
      <header className="app-topbar">
        <button
          type="button"
          className="menu-btn"
          aria-label={drawer ? 'اقفل الأقسام' : 'الأقسام'}
          aria-expanded={drawer}
          onClick={() => setDrawer((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
        <span className="topbar-title">{currentLabel}</span>
        {tab === 'mushaf' ? (
          <>
            <button type="button" className="topbar-action" onClick={copyMushafLink}>
              {pageCopied ? 'اتنسخ ✓' : 'لينك الصفحة'}
            </button>
          </>
        ) : null}
        <span className="topbar-brand">سبيل</span>
      </header>

      <InstallBar updateReady={updateReady} />

      {remembered && !track ? (
        <ResumeBar
          saved={remembered}
          onResume={() => {
            play(remembered.track)
            setRemembered(null)
          }}
          onDismiss={() => {
            forgetTrack()
            setRemembered(null)
          }}
        />
      ) : null}

      <div className="app-scrim" onClick={() => setDrawer(false)} aria-hidden={!drawer} />

      <aside className="sidebar">
        <div className="brand">
          <Logo size={44} />
          <div>
            <div className="brand-name">سبيل</div>
            <div className="brand-sub">ورد ودروس</div>
          </div>
        </div>

        <button type="button" className="sidebar-search" onClick={() => setSearchOpen(true)}>
          <span>ابحث في التطبيق…</span>
        </button>

        <nav className="nav">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item${tab === item.id ? ' active' : ''}`}
              onClick={() => navigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <span>
            نسخة <Ltr>{state.version}</Ltr> · الويب
          </span>
        </div>
      </aside>

      <main className="main">
        <ErrorBoundary key={`${tab}:${sheikh ?? ''}`}>
          {tab === 'home' ? (
            <Landing
              wird={wird}
              recent={recent}
              settings={state.settings}
              favIds={favIds}
              onToggleFavorite={(item) => void toggleFavorite(item)}
              onSettings={(patch) => void patchSettings(patch)}
              onOpenWird={() => navigate('wird')}
              onOpenAdhkari={() => navigate('adhkar')}
              onOpenSalati={(sub) => {
                setSalatiSubTab(sub)
                navigate('salati', { sub })
              }}
              onOpenMushafPage={(page) => {
                setStartPage(page)
                navigate('mushaf')
              }}
              onOpenDuas={() => navigate('duas')}
              onPlay={play}
              onPlayQueue={playQueue}
            />
          ) : null}
          {tab === 'salati' ? (
            <Salati
              settings={state.settings}
              onSettings={patchSettings}
              cityTimeZone={cityTimeZoneFor(state.settings)}
              initialSubTab={salatiSubTab}
              onOpenMushaf={() => navigate('mushaf')}
              onOpenAdhkari={(category) => {
                setAdhkarCategory(category ?? null)
                navigate('adhkar')
              }}
              onOpenWird={() => navigate('wird')}
            />
          ) : null}
          {tab === 'radio' ? <Radio activeTrackId={track?.videoId ?? null} onPlayQueue={playQueue} /> : null}
          {tab === 'ibtihalat' ? (
            <Ibtihalat
              activeTrackId={track?.videoId ?? null}
              favIds={favIds}
              onToggleFavorite={(item) => void toggleFavorite(item)}
              onPlayQueue={playQueue}
            />
          ) : null}
          {tab === 'wird' ? (
            <Home
              wird={wird}
              recent={recent}
              audioOnly={state.settings.audioOnly}
              onShare={() => setSharing(true)}
              onPlay={play}
              cityTimeZone={cityTimeZoneFor(state.settings)}
            />
          ) : null}
          {tab === 'adhkar' ? (
            <Adhkari categories={adhkar} initialCategory={adhkarCategory ?? undefined} cityTimeZone={cityTimeZoneFor(state.settings)} />
          ) : null}
          {tab === 'mushaf' ? (
            <Mushaf
              settings={state.settings}
              onSettings={patchSettings}
              startPage={route.page ?? startPage}
              onPlay={play}
              cityTimeZone={cityTimeZoneFor(state.settings)}
            />
          ) : null}
          {tab === 'lessons' && !sheikh ? (
            <div className="lessons-shell" onClickCapture={onLessonsClick}>
              <Lessons
                channels={state.channels}
                settings={state.settings}
                tools={state.tools}
                favIds={favIds}
                onToggleFavorite={(item) => void toggleFavorite(item)}
                onChannels={setChannels}
                onSettings={patchSettings}
                onOpenSettings={() => navigate('settings')}
                focusChannel={focusChannel}
                onPlay={play}
                onPlayQueue={playQueue}
              />
            </div>
          ) : null}
          {tab === 'lessons' && sheikh ? (
            <SheikhPage
              slug={sheikh}
              channels={state.channels}
              settings={state.settings}
              tools={state.tools}
              favIds={favIds}
              onToggleFavorite={(item) => void toggleFavorite(item)}
              onChannels={setChannels}
              onSettings={patchSettings}
              onOpenSettings={() => navigate('settings')}
              onPlay={play}
              onPlayQueue={playQueue}
              onBack={() => navigate('lessons')}
              onName={setSheikhName}
            />
          ) : null}
          {tab === 'playlists' ? (
            <Playlists
              channels={state.channels.map((entry) => entry.name)}
              audioOnly={state.settings.audioOnly}
              favorites={favorites}
              onFavoritesChange={setFavorites}
              onPlay={play}
              onPlayAll={(tracks) => playQueue(tracks, 0)}
            />
          ) : null}
          {tab === 'khatma' ? (
            <KhatmaScreen
              onOpenPage={(page) => {
                setStartPage(page)
                navigate('mushaf')
              }}
            />
          ) : null}
          {tab === 'duas' ? (
            <Duas categories={duas} initialCategory={focusDuaCategory} cityTimeZone={cityTimeZoneFor(state.settings)} />
          ) : null}
          {tab === 'library' ? <Library cityTimeZone={cityTimeZoneFor(state.settings)} /> : null}
          {tab === 'tilawat' ? <Tilawat onPlay={play} /> : null}
          {tab === 'sources' ? <Sources /> : null}
          {tab === 'settings' ? (
            <SettingsPanel
              state={state}
              onSettings={patchSettings}
              onTools={(tools) => setState((prev) => (prev ? { ...prev, tools } : prev))}
              onRestored={() => void loadBoot()}
            />
          ) : null}
        </ErrorBoundary>
      </main>

      {track ? (
        <WebPlayer
          track={track}
          queue={queue}
          queueIndex={queueIndex}
          cookiesFromBrowser={state.settings.cookiesFromBrowser}
          volume={state.settings.volume}
          favored={favIds.has(track.videoId)}
          onToggleFavorite={() =>
            void toggleFavorite({
              videoId: track.videoId,
              title: track.title,
              channel: track.channel ?? '',
              durationSeconds: track.durationSeconds ?? 0,
              audioUrl: track.audioUrl ?? null,
              playlistId: track.playlistId ?? null
            })
          }
          onSelectIndex={setQueueIndex}
          onNext={nextTrack}
          onPrev={prevTrack}
          onCookiesChange={(browser) => patchSettings({ cookiesFromBrowser: browser })}
          onVolumeChange={(volume) => void patchSettings({ volume })}
          cityTimeZone={cityTimeZoneFor(state.settings)}
          onClose={() => {
            // قفل المشغّل ما يضيّعش الدرس: الشريط تحت بيرجّعه بضغطة، من نفس
            // السجل اللي اتكتب أول ما اتشغّل (rememberTrack).
            setRemembered(loadRememberedTrack())
            setQueue([])
            setQueueIndex(0)
            refreshRecent()
          }}
        />
      ) : null}

      {searchOpen ? (
        <Search
          channels={state.channels}
          duas={duas}
          audioOnly={state.settings.audioOnly}
          onClose={() => setSearchOpen(false)}
          onPlay={play}
          onPlayQueue={playQueue}
          onOpenChannel={(id) => {
            setFocusChannel(id)
            navigate('lessons')
          }}
          onOpenPage={(page) => {
            setStartPage(page)
            navigate('mushaf')
          }}
          onOpenDuas={(catId) => {
            setFocusDuaCategory(catId ?? null)
            navigate('duas')
          }}
          onOpenAdhkari={() => navigate('adhkar')}
        />
      ) : null}

      {sharing ? (
        <ShareCard
          payload={wird ? { kind: 'verse', text: wird.verse.text, reference: wird.verse.ref } : undefined}
          onClose={() => setSharing(false)}
        />
      ) : null}
    </div>
  )
}

void loadPositions
