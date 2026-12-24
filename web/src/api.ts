/**
 * سبيل على الويب — the same `window.sabil` contract the desktop and the phone
 * call, answered by the browser itself.
 *
 * Every shared screen (المصحف، صلاتي، المكتبة، الختمة، الأذكار، الدروس…) asks for
 * data through this one object and knows nothing about where it runs. On the
 * desktop the answers come from an Electron main process with files on disk; on
 * the phone from native code; here they come from localStorage, the bundled
 * content, the published library files and — for lessons — an index built by
 * GitHub Actions, because a browser is not allowed to read youtube.com.
 */
import type {
  AdhkarCategory,
  AppState,
  Channel,
  ChannelLessons,
  DuaCategory,
  HadithBookId,
  JobStatus,
  Lesson,
  LibraryBook,
  LibraryHadith,
  LibraryInfo,
  LibrarySearchResult,
  PlaybackPosition,
  ProseBookInfo,
  ProseChapter,
  RecitationEdition,
  Reflection,
  Settings,
  StreamSource,
  TafsirAyahResult,
  TafsirBookId,
  TafsirSearchResult,
  ToolState,
  WirdDay
} from '@core/src/shared/types'
import { buildBackupPayload, parseBackupJson } from '@core/src/shared/backup'
import { mergeChannels, parseChannelInput, type SeedChannel } from '@core/src/shared/channels'
import { findSeriesSource } from '@core/src/shared/directory'
import {
  applyPartProgressData,
  createKhatmaData,
  deleteKhatmaData,
  KHATMA_CODE_PREFIX,
  normalizeKhatmaFile,
  parsePartCodePayload,
  setPageReadData,
  type KhatmaFile
} from '@core/src/shared/khatma'
import {
  hadithBooksSummary,
  indexHadithFile,
  searchHadithIndex,
  searchProseChapters,
  searchTafsirFile,
  TAFSIR_BOOKS,
  tafsirAyahFromFile,
  tafsirSuraFromFile,
  type IndexedHadithBook,
  type RawHadithFile,
  type RawTafsirFile
} from '@core/src/shared/library-core'
import { buildMushafMeta, buildMushafPage, buildSuraPages, searchMushaf, type QuranDataset } from '@core/src/shared/mushaf'
import {
  addToPlaylistData,
  createPlaylistData,
  deletePlaylistData,
  moveInPlaylistData,
  normalizePlaylistFile,
  parseImportedPlaylistPayload,
  PLAYLIST_CODE_PREFIX,
  removeFromPlaylistData,
  renamePlaylistData,
  toggleFavoriteData,
  type PlaylistFile,
  type PlaylistItem
} from '@core/src/shared/playlists'
import { normalizeSettings } from '@core/src/shared/settings'
import { dateKey, streak, toggleWirdItem, wirdFor, type WirdItemKey, type WirdLog } from '@core/src/shared/wird'
import { parseArchiveAudioMetadata } from '@core/src/shared/archive'
import { extractRssFeedTitle, parsePodcastRss } from '@core/src/shared/rss'
import adhkarContent from '@core/src/shared/content/adhkar.json'
import channelsContent from '@core/src/shared/content/channels.json'
import duasContent from '@core/src/shared/content/duas.json'
import recitersContent from '@core/src/shared/content/reciters.json'
import seriesContent from '@core/src/shared/content/series.json'
import wirdContent from '@core/src/shared/content/wird.json'
import { loadIndex } from './data'
import { urlFor } from './routes'
import { copyToClipboard, decodeShareCode, encodeShareCode, readJson, writeJson } from './storage'

/**
 * العنوان بيمشي مع الصفحة اللي أنت واقف عليها. المصحف بيكتب موضعه بعد ما
 * الصفحة تستقر (مش و هو بيقلّب)، و هنا بنحط نفس الصفحة في العنوان عشان
 * الـreload والرابط اللي تبعته لحد يفتحوا على نفس المكان. أي فشل هنا بيتجاهل:
 * شريط العنوان راحة، مش شرط لعرض الصفحة.
 */
function syncMushafUrl(page: number): void {
  try {
    const target = urlFor('mushaf', { page })
    const here = `${window.location.pathname}${window.location.search}`
    if (here === target) return
    const herePath = window.location.pathname.replace(/\/+$/, '')
    const targetPath = target.replace(/\?.*$/, '').replace(/\/+$/, '')
    if (herePath !== targetPath) return
    window.history.replaceState(window.history.state, '', target)
  } catch {
    /* no address bar to keep in sync */
  }
}

export const APP_VERSION = __APP_VERSION__

/**
 * The Qur'an's text and قصص الأنبياء are three megabytes between them, and most
 * visits never open either. They ship as their own files and are fetched the
 * first time a screen actually needs them, so the app opens on the small shell
 * instead of waiting for the whole library.
 */
let quranCache: QuranDataset | null = null
async function loadQuran(): Promise<QuranDataset> {
  if (!quranCache) {
    const loaded = (await import('@core/src/shared/content/quran.json')) as unknown as { default?: QuranDataset }
    quranCache = (loaded.default ?? (loaded as unknown as QuranDataset))
  }
  return quranCache
}

type QisasFile = { chapters: ProseChapter[] }
let qisasCache: QisasFile | null = null
async function loadQisas(): Promise<QisasFile> {
  if (!qisasCache) {
    const loaded = (await import('@core/src/shared/content/qisas.json')) as unknown as { default?: QisasFile }
    qisasCache = (loaded.default ?? (loaded as unknown as QisasFile))
  }
  return qisasCache
}
/**
 * أحمد كاسب: صوته بيتقدّم من استضافة way2quran نفسها، مش من عندنا.
 * إصدار audio-kaseb اللي كان على GitHub اتشال (شروط way2quran بتمنع إعادة
 * الاستضافة)، فالعنوان اللي في الكتالوج بقى 404. الكتالوج في الكور ومش بتاعي،
 * فالتصحيح هنا: القاعدة بتتغيّر لاستضافة way2quran، والملفات بأرقام السور من
 * غير تصفير (99.mp3 للعلق)، وشروطهم بتطلب نسبة ظاهرة ولينك لصفحة القارئ.
 */
const KASEB_ID = 'ahmed-kaseb'
const KASEB_BASE = 'https://media.way2quran.com/ahmed-kaseb/hafs-an-asim/'
export const KASEB_PAGE = 'https://way2quran.com/en/reciters/ahmed-kaseb?recitationSlug=hafs-an-asim'
export const KASEB_CREDIT = 'الصوت من way2quran.com — صفحة القارئ'

const allReciters = (recitersContent.reciters as RecitationEdition[]).map((entry) =>
  entry.id === KASEB_ID
    ? { ...entry, surahBase: KASEB_BASE, surahPattern: 'padded' as const }
    : entry
)

const SETTINGS_KEY = 'sabil.settings'
const WIRD_LOG_KEY = 'sabil.wird-log'
const CHANNELS_KEY = 'sabil.channels'
const MUSHAF_KEY = 'sabil.mushaf'
const KHATMA_KEY = 'sabil.khatmas'
const PLAYLISTS_KEY = 'sabil.playlists.v2'
const POSITIONS_KEY = 'sabil.positions'
const REFLECTIONS_KEY = 'sabil.reflections'
const SEEN_KEY = 'sabil.lessons-seen'

const NO_TOOLS: ToolState = {
  ytdlp: { available: false, path: null, version: null, how: null, trust: 'missing' },
  ffmpeg: { available: false, path: null }
}

const NO_DOWNLOADS = 'التحميل للأوفلاين موجود في نسخة الديسكتوب والموبايل. هنا الدروس بتتفرّج من يوتيوب مباشرة، والتلاوات بتتسمع من المصدر المرخّص.'

/* ------------------------------------------------------------- settings */

export function loadSettings(): Settings {
  return normalizeSettings(readJson<Partial<Settings>>(SETTINGS_KEY, {}), '')
}

function saveSettings(patch: Partial<Settings>): Settings {
  const next = normalizeSettings({ ...loadSettings(), ...patch }, '')
  writeJson(SETTINGS_KEY, next)
  applyThemeLive(next.theme)
  return next
}

export function applyThemeLive(theme: Settings['theme']): void {
  if (theme === 'system') {
    document.documentElement.removeAttribute('data-theme')
  } else {
    document.documentElement.setAttribute('data-theme', theme)
  }
}

/* ------------------------------------------------------------- channels */

function loadChannels(): Channel[] {
  const mine = readJson<Channel[]>(CHANNELS_KEY, [])
  return mergeChannels(channelsContent.channels as SeedChannel[], mine)
}

function saveUserChannels(list: Channel[]): Channel[] {
  writeJson(CHANNELS_KEY, list)
  return loadChannels()
}

/* --------------------------------------------------------------- wird */

const wirdData = {
  verses: (wirdContent as unknown as { verses: WirdDay['verse'][] }).verses,
  adhkar: (wirdContent as unknown as { adhkar: WirdDay['dhikr'][] }).adhkar,
  duas: (wirdContent as unknown as { duas: WirdDay['dua'][] }).duas
}

function loadWirdLog(): WirdLog {
  const stored = readJson<WirdLog>(WIRD_LOG_KEY, { days: {} })
  return stored && typeof stored.days === 'object' && stored.days !== null ? stored : { days: {} }
}

/* ------------------------------------------------------------ khatma */

function loadKhatmaFile(): KhatmaFile {
  return normalizeKhatmaFile(readJson<unknown>(KHATMA_KEY, null))
}

function saveKhatmaFile(next: KhatmaFile): KhatmaFile {
  writeJson(KHATMA_KEY, next)
  return next
}

/* ---------------------------------------------------------- playlists */

function loadPlaylistFile(): PlaylistFile {
  return normalizePlaylistFile(readJson<unknown>(PLAYLISTS_KEY, null))
}

function savePlaylistFile(next: PlaylistFile): PlaylistFile {
  writeJson(PLAYLISTS_KEY, next)
  return next
}

/* --------------------------------------------------------- reflections */

function loadReflections(): Reflection[] {
  const list = readJson<Reflection[]>(REFLECTIONS_KEY, [])
  return Array.isArray(list) ? list.filter((entry) => entry && typeof entry.key === 'string') : []
}

function saveReflectionsList(list: Reflection[]): Reflection[] {
  const sorted = [...list].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  writeJson(REFLECTIONS_KEY, sorted)
  return sorted
}

/* ----------------------------------------------------------- positions */

export function loadPositions(): PlaybackPosition[] {
  const stored = readJson<PlaybackPosition[]>(POSITIONS_KEY, [])
  if (!Array.isArray(stored)) return []
  return stored.filter((item) => item && item.videoId && item.seconds > 3).sort((a, b) => b.at - a.at)
}

export function savePlaybackPosition(position: PlaybackPosition): void {
  const list = readJson<PlaybackPosition[]>(POSITIONS_KEY, []).filter((item) => item.videoId !== position.videoId)
  list.unshift(position)
  writeJson(POSITIONS_KEY, list.slice(0, 80))
}

/* ------------------------------------------------------------- library */

const hadithCache = new Map<HadithBookId, IndexedHadithBook | null>()
const hadithLoading = new Map<HadithBookId, Promise<IndexedHadithBook | null>>()
const tafsirCache = new Map<TafsirBookId, RawTafsirFile | null>()
const tafsirLoading = new Map<TafsirBookId, Promise<RawTafsirFile | null>>()

async function fetchLibraryJson<T>(bookId: string): Promise<T | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}library/${bookId}.json`)
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

async function loadHadithBook(bookId: HadithBookId): Promise<IndexedHadithBook | null> {
  if (hadithCache.has(bookId)) return hadithCache.get(bookId) ?? null
  let pending = hadithLoading.get(bookId)
  if (!pending) {
    pending = fetchLibraryJson<RawHadithFile>(bookId).then((raw) => {
      const indexed = raw ? indexHadithFile(bookId, raw) : null
      hadithCache.set(bookId, indexed)
      hadithLoading.delete(bookId)
      return indexed
    })
    hadithLoading.set(bookId, pending)
  }
  return pending
}

async function loadTafsirBook(bookId: TafsirBookId): Promise<RawTafsirFile | null> {
  if (tafsirCache.has(bookId)) return tafsirCache.get(bookId) ?? null
  let pending = tafsirLoading.get(bookId)
  if (!pending) {
    pending = fetchLibraryJson<RawTafsirFile>(bookId).then((raw) => {
      tafsirCache.set(bookId, raw)
      tafsirLoading.delete(bookId)
      return raw
    })
    tafsirLoading.set(bookId, pending)
  }
  return pending
}

/* ------------------------------------------------------- downloads (web) */

/** A browser download: the file goes to his own Downloads folder, nothing else. */
function browserDownload(url: string, filename: string): void {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  anchor.target = '_blank'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const anchor = document.createElement('a')
  anchor.href = dataUrl
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
}

function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.click()
  })
}

/* ---------------------------------------------------------------- rss */

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

/* ----------------------------------------------------------------- api */

const noop = (): (() => void) => () => {}

const api = {
  initialTab: null as string | null,
  autoPlay: null as string | null,
  localTest: null as string | null,
  startPage: null as string | null,

  state: async (): Promise<AppState> => ({
    settings: loadSettings(),
    tools: NO_TOOLS,
    channels: loadChannels(),
    version: APP_VERSION,
    platform: 'web' as unknown as AppState['platform']
  }),

  wird: async (): Promise<WirdDay> => wirdFor(wirdData),
  duas: async (): Promise<DuaCategory[]> => duasContent.categories as DuaCategory[],
  adhkar: async (): Promise<AdhkarCategory[]> => (adhkarContent.categories ?? []) as AdhkarCategory[],

  /* ---------------------------------------------------------- المكتبة */

  libraryInfo: async (bookId: HadithBookId = 'bukhari'): Promise<LibraryInfo | null> => {
    const book = await loadHadithBook(bookId)
    return book?.info ?? null
  },
  libraryBooks: async (bookId: HadithBookId = 'bukhari'): Promise<LibraryBook[]> => {
    const book = await loadHadithBook(bookId)
    return book ? hadithBooksSummary(book) : []
  },
  librarySearch: async (query: string, bookId: HadithBookId = 'bukhari'): Promise<LibrarySearchResult> => {
    const book = await loadHadithBook(bookId)
    if (!book) return { total: 0, hits: [], missing: true }
    return searchHadithIndex(book, query, 40)
  },
  libraryHadith: async (n: number, bookId: HadithBookId = 'bukhari'): Promise<LibraryHadith | null> => {
    const book = await loadHadithBook(bookId)
    const found = book?.entries.find((entry) => entry.n === n)
    return found ? { n: found.n, book: found.book, text: found.text, chapterTitle: found.chapterTitle } : null
  },
  libraryBook: async (bookNum: number, bookId: HadithBookId = 'bukhari'): Promise<LibraryHadith[]> => {
    const book = await loadHadithBook(bookId)
    if (!book) return []
    return book.entries
      .filter((entry) => entry.book === bookNum)
      .map((entry) => ({ n: entry.n, book: entry.book, text: entry.text, chapterTitle: entry.chapterTitle }))
  },

  /* ------------------------------------------------------ قصص الأنبياء */

  proseInfo: async (): Promise<ProseBookInfo> => {
    const { chapters: _chapters, ...info } = (await loadQisas()) as unknown as ProseBookInfo & { chapters: ProseChapter[] }
    return info as ProseBookInfo
  },
  proseChapters: async (): Promise<Array<{ index: number; volume: string; title: string; paragraphs: number }>> => {
    const { chapters } = await loadQisas()
    return chapters.map((chapter) => ({
      index: chapter.index,
      volume: chapter.volume,
      title: chapter.title,
      paragraphs: 0
    }))
  },
  proseChapter: async (index: number): Promise<ProseChapter | null> => {
    const { chapters } = await loadQisas()
    return chapters.find((chapter) => chapter.index === index) ?? null
  },
  proseSearch: async (query: string): Promise<{ total: number; hits: Array<{ index: number; title: string; snippet: string }> }> => {
    const { chapters } = await loadQisas()
    return searchProseChapters(chapters, query)
  },

  /* ------------------------------------------------------------- تفسير */

  tafsirAyah: async (bookId: TafsirBookId, sura: number, aya: number): Promise<TafsirAyahResult> => {
    const meta = TAFSIR_BOOKS.find((book) => book.id === bookId) ?? TAFSIR_BOOKS[0]
    const raw = await loadTafsirBook(bookId)
    if (!raw) return { bookId, title: meta.title, author: meta.author, text: null, missing: true }
    return { bookId, title: meta.title, author: meta.author, text: tafsirAyahFromFile(raw, sura, aya) }
  },
  tafsirSura: async (bookId: TafsirBookId, sura: number): Promise<{ ayahs: string[]; missing?: boolean }> => {
    const raw = await loadTafsirBook(bookId)
    if (!raw) return { ayahs: [], missing: true }
    return { ayahs: tafsirSuraFromFile(raw, sura) }
  },
  tafsirSearch: async (bookId: TafsirBookId, query: string): Promise<TafsirSearchResult> => {
    const raw = await loadTafsirBook(bookId)
    if (!raw) return { total: 0, hits: [], missing: true }
    return searchTafsirFile(raw, query, 35)
  },

  /* --------------------------------------------------------- تدبّراتي */

  reflections: async (): Promise<Reflection[]> => loadReflections(),
  reflectionSave: async (entry: Reflection): Promise<Reflection[]> => {
    const next = loadReflections().filter((item) => item.key !== entry.key)
    next.unshift(entry)
    return saveReflectionsList(next)
  },
  reflectionDelete: async (key: string): Promise<Reflection[]> =>
    saveReflectionsList(loadReflections().filter((item) => item.key !== key)),

  /* ------------------------------------------------ نسخة احتياطية / ريست */

  backupExport: async (local?: Record<string, unknown>): Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }> => {
    const payload = buildBackupPayload({
      settings: loadSettings() as unknown as Record<string, unknown>,
      channels: readJson<Channel[]>(CHANNELS_KEY, []),
      khatmas: loadKhatmaFile(),
      playlists: loadPlaylistFile(),
      mushaf: readJson<Record<string, unknown>>(MUSHAF_KEY, {}),
      wirdLog: loadWirdLog(),
      reflections: loadReflections(),
      positions: readJson<PlaybackPosition[]>(POSITIONS_KEY, []),
      tasbih: readJson<unknown>('sabil.tasbih.v1', undefined),
      adhkar: readJson<unknown>('sabil.adhkar.log.v1', undefined),
      activity: readJson<unknown>('sabil.activity.v1', undefined),
      lessonNotes: readJson<unknown[]>('sabil.lesson-notes.v1', []),
      worship: readJson<unknown>('sabil.worship.v1', undefined)
    })
    const stamp = new Date().toISOString().slice(0, 10)
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    downloadDataUrl(url, `sabil-backup-${stamp}.json`)
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
    if (local && typeof local === 'object') {
      // The screens pass their own local state too; keep it with the rest.
      try {
        window.localStorage.setItem('sabil.backup.last-export.v1', JSON.stringify({ at: Date.now() }))
      } catch {
        // ignore
      }
    }
    return { ok: true, path: `sabil-backup-${stamp}.json` }
  },

  backupImport: async (): Promise<{ ok: boolean; canceled?: boolean; error?: string; local?: Record<string, unknown> | null }> => {
    const file = await pickFile('application/json,.json')
    if (!file) return { ok: false, canceled: true }
    const text = await file.text()
    const parsed = parseBackupJson(text)
    if (!parsed.ok) return { ok: false, error: parsed.error }
    const data = parsed.backup.data
    if (data.settings && typeof data.settings === 'object') saveSettings(data.settings as Partial<Settings>)
    if (Array.isArray(data.channels)) writeJson(CHANNELS_KEY, data.channels)
    if (data.khatmas) saveKhatmaFile(normalizeKhatmaFile(data.khatmas))
    if (data.playlists) savePlaylistFile(normalizePlaylistFile(data.playlists))
    if (data.mushaf && typeof data.mushaf === 'object') writeJson(MUSHAF_KEY, data.mushaf)
    if (data.wirdLog && typeof data.wirdLog === 'object') writeJson(WIRD_LOG_KEY, data.wirdLog)
    if (Array.isArray(data.reflections)) saveReflectionsList(data.reflections as Reflection[])
    if (Array.isArray(data.positions)) writeJson(POSITIONS_KEY, data.positions)
    const local: Record<string, unknown> = {}
    if (data.tasbih) local['sabil.tasbih.v1'] = data.tasbih
    if (data.adhkar) local['sabil.adhkar.log.v1'] = data.adhkar
    if (data.activity) local['sabil.activity.v1'] = data.activity
    if (Array.isArray(data.lessonNotes)) local['sabil.lesson-notes.v1'] = data.lessonNotes
    if (data.worship) local['sabil.worship.v1'] = data.worship
    for (const [key, value] of Object.entries(local)) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
      } catch {
        // ignore
      }
    }
    return { ok: true, local: local as Record<string, unknown> }
  },

  resetInventory: async (): Promise<{
    bookmarks: number
    verseMarks: number
    khatmas: number
    playlists: number
    favorites: number
    wirdDays: number
    positions: number
    reflections: number
    channels: number
    downloads: number
  }> => {
    const mushaf = readJson<{ bookmarks?: number[]; verseMarks?: unknown[] }>(MUSHAF_KEY, {})
    const counts = {
      bookmarks: (mushaf.bookmarks ?? []).length,
      verseMarks: (mushaf.verseMarks ?? []).length,
      khatmas: loadKhatmaFile().khatmas.length,
      playlists: loadPlaylistFile().playlists.length,
      favorites: loadPlaylistFile().favorites.length,
      wirdDays: Object.keys(loadWirdLog().days).length,
      positions: readJson<PlaybackPosition[]>(POSITIONS_KEY, []).length,
      reflections: loadReflections().length,
      channels: readJson<Channel[]>(CHANNELS_KEY, []).length,
      downloads: 0
    }
    writeJson(MUSHAF_KEY, {})
    saveKhatmaFile({ version: 1, khatmas: [] })
    savePlaylistFile({ version: 1, playlists: [], favorites: [] })
    writeJson(WIRD_LOG_KEY, { days: {} })
    writeJson(POSITIONS_KEY, [])
    writeJson(REFLECTIONS_KEY, [])
    writeJson(CHANNELS_KEY, [])
    return counts
  },

  resetAll: async (scope: 'settings' | 'all'): Promise<{ ok: boolean; error?: string }> => {
    try {
      const keep = ['sabil.settings']
      const keys: string[] = []
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i)
        if (key && key.startsWith('sabil.')) keys.push(key)
      }
      for (const key of keys) {
        if (scope === 'settings' && !keep.includes(key)) continue
        window.localStorage.removeItem(key)
      }
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  /* ------------------------------------------------------------ قنوات */

  channels: async (): Promise<Channel[]> => loadChannels(),

  addChannel: async (input: string): Promise<Channel[]> => {
    const parsed = parseChannelInput(input)
    if (!parsed || !parsed.url) throw new Error('الرابط ده مش مفهوم. الصق رابط قناة أو قائمة تشغيل من يوتيوب.')
    const mine = readJson<Channel[]>(CHANNELS_KEY, [])
    const id = parsed.id ?? parsed.channelId ?? parsed.url
    const channel: Channel = {
      id,
      name: parsed.fallbackName ?? parsed.channelId ?? 'قناة جديدة',
      url: parsed.url,
      channelId: parsed.channelId ?? null,
      verified: false,
      userAdded: true,
      note: 'قناة أضفتها بنفسك — قايمة دروسها بتتحدّث مع نسخة الموقع اليومية.',
      addedAt: Date.now()
    }
    return saveUserChannels([...mine.filter((entry) => entry.id !== id), channel])
  },

  removeChannel: async (id: string): Promise<Channel[]> =>
    saveUserChannels(readJson<Channel[]>(CHANNELS_KEY, []).filter((entry) => entry.id !== id)),

  /* ----------------------------------------------------------- الدروس */

  lessons: async (channelId: string, request?: boolean | { force?: boolean; more?: boolean }): Promise<ChannelLessons> => {
    const force = typeof request === 'boolean' ? request : request?.force === true
    const index = await loadIndex()
    const entry = index.channels[channelId]
    const channel =
      loadChannels().find((item) => item.id === channelId) ??
      findSeriesSource(seriesContent.series as unknown as Parameters<typeof findSeriesSource>[0], channelId)

    if (entry && entry.lessons.length > 0 && !force) {
      return {
        channelId,
        lessons: entry.lessons,
        total: entry.total,
        hasMore: entry.hasMore,
        fetchedAt: entry.fetchedAt,
        error: null
      }
    }

    // A channel he added himself is not in the published index yet: try the
    // source directly. YouTube answers no CORS header, so this only works for
    // RSS feeds (podcasts), and the message says so instead of showing nothing.
    if (!entry && channel?.url) {
      try {
        const text = await fetchText(channel.url)
        const lessons = parsePodcastRss(text, 120)
        if (lessons.length > 0) {
          return { channelId, lessons, total: lessons.length, hasMore: false, fetchedAt: Date.now(), error: null }
        }
      } catch {
        // fall through to the message below
      }
      return {
        channelId,
        lessons: [],
        total: null,
        hasMore: false,
        fetchedAt: null,
        error: 'قنوات يوتيوب بتتقرأ من فهرس الموقع اللي بيتحدّث كل يوم، والقناة دي لسه مش فيه. جرّب بكرة، أو الصق رابط قائمة تشغيل بودكاست RSS.'
      }
    }

    return {
      channelId,
      lessons: entry?.lessons ?? [],
      total: entry?.total ?? null,
      hasMore: entry?.hasMore ?? false,
      fetchedAt: entry?.fetchedAt ?? null,
      error: entry ? null : 'القناة دي مش موجودة في القايمة.'
    }
  },

  seriesLessons: async (playlistId: string, limit = 80, _force = false): Promise<Lesson[]> => {
    const index = await loadIndex()
    const found = index.series[playlistId]
    return found ? found.slice(0, limit) : []
  },

  rssLessons: async (rssUrl: string, limit = 120, _force = false): Promise<Lesson[]> => {
    const text = await fetchText(rssUrl)
    return parsePodcastRss(text, limit)
  },

  archiveLessons: async (archiveId: string, limit = 200, _force = false): Promise<Lesson[]> => {
    const index = await loadIndex()
    if (index.archive[archiveId]) return index.archive[archiveId].slice(0, limit)
    const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(archiveId)}`)
    if (!res.ok) throw new Error(`أرشيف.org مش راضي يفتح دلوقتي (HTTP ${res.status}).`)
    const json = (await res.json()) as unknown
    return parseArchiveAudioMetadata(archiveId, json, limit)
  },

  newLessons: async (): Promise<Array<{ videoId: string; title: string; channel: string; durationSeconds: number | null; at: number | null }>> => {
    const index = await loadIndex()
    const seen = readJson<Record<string, string[]> | null>(SEEN_KEY, null)
    if (!seen) return []
    const names = new Map(loadChannels().map((entry) => [entry.id, entry.name]))
    const out: Array<{ videoId: string; title: string; channel: string; durationSeconds: number | null; at: number | null }> = []
    for (const [channelId, entry] of Object.entries(index.channels)) {
      const known = new Set(seen[channelId] ?? [])
      for (const lesson of entry.lessons) {
        if (known.has(lesson.videoId)) continue
        out.push({
          videoId: lesson.videoId,
          title: lesson.title,
          channel: names.get(channelId) ?? '',
          durationSeconds: lesson.durationSeconds,
          at: entry.fetchedAt
        })
      }
    }
    return out
  },

  newLessonsSeen: async (): Promise<{ ok: boolean }> => {
    const index = await loadIndex()
    const seen: Record<string, string[]> = {}
    for (const [channelId, entry] of Object.entries(index.channels)) {
      seen[channelId] = entry.lessons.map((lesson) => lesson.videoId)
    }
    writeJson(SEEN_KEY, seen)
    return { ok: true }
  },

  thumb: async (videoId: string): Promise<string | null> =>
    /^[\w-]{6,}$/.test(videoId) ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : null,

  seriesThumb: async (playlistId: string): Promise<string | null> => {
    const index = await loadIndex()
    const videoId = index.thumbs[playlistId]
    return videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : null
  },

  ibtihalSource: async (sourceId: string): Promise<Array<{ videoId: string; title: string; durationSeconds: number | null }>> => {
    const index = await loadIndex()
    return index.ibtihal[sourceId] ?? []
  },

  radioLive: async (channelId: string): Promise<{ videoId: string; title: string; channel: string }> => {
    const index = await loadIndex()
    const uc = index.live[channelId]
    if (!uc) throw new Error('البث المباشر ده مش متسجّل في النسخة الحالية. جرّب الإذاعات التانية.')
    return { videoId: `live:${uc}`, title: 'بث مباشر', channel: 'يوتيوب' }
  },

  radioStatus: async (): Promise<{ status: Record<string, boolean> }> => ({ status: {} }),

  /* ----------------------------------------------------------- الأذكار */

  reciters: async (): Promise<{ reciters: RecitationEdition[] }> => ({ reciters: allReciters }),
  series: async (): Promise<unknown> => seriesContent,

  /* ----------------------------------------------------------- الوِرد */

  wirdLog: async (): Promise<any> => {
    const data = loadWirdLog()
    return { days: data.days, streak: streak(data, dateKey()) }
  },
  wirdToggle: async (day: string, item: string, done: boolean): Promise<any> => {
    const data = toggleWirdItem(loadWirdLog(), day, item as WirdItemKey, done)
    writeJson(WIRD_LOG_KEY, data)
    return { days: data.days, streak: streak(data, dateKey()) }
  },

  /* ---------------------------------------------------------- المصحف */

  mushafMeta: async () => buildMushafMeta(await loadQuran()),
  /**
   * آخر صفحة اتقرأت، عشان كارت «كمّل قراءتك» في الرئيسية. نفس شكل رد
   * الديسكتوب بالحرف: صفحة + سورة، أو null لو ما فيش موضع محفوظ.
   */
  mushafResume: async (): Promise<{ page: number; sura: number | null; suraName: string | null; at: string | null } | null> => {
    const state = readJson<{ lastPage?: number; lastPageAt?: string; bookmarks?: number[] }>(MUSHAF_KEY, {})
    const last = Number(state.lastPage)
    if (!Number.isFinite(last) || last < 1) return null
    const page = Math.max(1, Math.min(604, Math.round(last)))
    const quran = await loadQuran()
    const data = buildMushafPage(quran, page, state)
    const top = data.ayahs[0]
    const sura = top ? quran.suras.find((entry) => entry.n === top.sura) : undefined
    return { page, sura: sura?.n ?? null, suraName: sura?.name ?? null, at: state.lastPageAt ?? null }
  },
  mushafPage: async (page: number) => buildMushafPage(await loadQuran(), page, readJson(MUSHAF_KEY, {})),
  mushafOpen: async (page: number) => {
    const state = readJson<{ lastPage?: number; bookmarks?: number[] }>(MUSHAF_KEY, {})
    const settled = Math.max(1, Math.min(604, Math.round(page)))
    writeJson(MUSHAF_KEY, { ...state, lastPage: settled })
    syncMushafUrl(settled)
    return { ok: true }
  },
  mushafBookmark: async (page: number) => {
    const state = readJson<{ lastPage?: number; bookmarks?: number[]; verseMarks?: unknown[] }>(MUSHAF_KEY, {})
    const set = new Set(state.bookmarks ?? [])
    if (set.has(page)) set.delete(page)
    else set.add(page)
    const bookmarks = [...set].sort((a, b) => a - b)
    writeJson(MUSHAF_KEY, { ...state, bookmarks })
    return { bookmarks }
  },
  mushafVerseMarks: async (): Promise<{ marks: Array<{ sura: number; aya: number; page: number }> }> => {
    const state = readJson<{ verseMarks?: Array<{ sura: number; aya: number; page: number }> }>(MUSHAF_KEY, {})
    return { marks: state.verseMarks ?? [] }
  },
  mushafVerseMark: async (sura: number, aya: number, page: number): Promise<{ marks: Array<{ sura: number; aya: number; page: number }> }> => {
    const state = readJson<{ verseMarks?: Array<{ sura: number; aya: number; page: number }> }>(MUSHAF_KEY, {})
    const list = state.verseMarks ?? []
    const exists = list.some((mark) => mark.sura === sura && mark.aya === aya)
    const verseMarks = exists ? list.filter((mark) => !(mark.sura === sura && mark.aya === aya)) : [...list, { sura, aya, page }]
    writeJson(MUSHAF_KEY, { ...state, verseMarks })
    return { marks: verseMarks }
  },
  mushafSearch: async (query: string) => ({ matches: searchMushaf(await loadQuran(), String(query ?? '')) }),
  suraPages: async () => buildSuraPages(await loadQuran()),

  /* ---------------------------------------------------------- التلاوات */

  recitePlan: async (editionId: string, sura: number, _ayahCount: number) => {
    const reciter = allReciters.find((entry) => entry.id === editionId)
    if (!reciter || !reciter.surahBase) throw new Error('القارئ ده مش متاح للتشغيل هنا.')
    const suraMeta = (await loadQuran()).suras[sura - 1]
    const suraName = suraMeta?.name ?? `سورة ${sura}`
    const remote = `${reciter.surahBase}${String(sura).padStart(3, '0')}.mp3`
    return { kind: 'surah' as const, files: [remote], local: false, title: suraName, reciter: reciter.name }
  },

  reciteDownload: async (editionId: string, sura: number, _ayahCount: number) => {
    const reciter = allReciters.find((entry) => entry.id === editionId)
    if (!reciter || !reciter.surahBase) throw new Error('التحميل مش متاح للقارئ ده.')
    const suraMeta = (await loadQuran()).suras[sura - 1]
    const suraName = suraMeta?.name ?? `سورة ${sura}`
    const remote = `${reciter.surahBase}${String(sura).padStart(3, '0')}.mp3`
    browserDownload(remote, `${suraName} - ${reciter.name}.mp3`)
    return { kind: 'surah' as const, files: 1 }
  },

  /* ----------------------------------------------------------- الختمة */

  khatmas: async () => loadKhatmaFile().khatmas,
  khatmaCreate: async (name: string, parts: number, names: string[]) =>
    saveKhatmaFile(createKhatmaData(loadKhatmaFile(), name, parts, names ?? [])),
  khatmaDelete: async (id: string) => saveKhatmaFile(deleteKhatmaData(loadKhatmaFile(), id)),
  khatmaPage: async (khatmaId: string, partId: string, page: number, isRead: boolean) =>
    saveKhatmaFile(setPageReadData(loadKhatmaFile(), khatmaId, partId, page, isRead)),
  khatmaCode: async (khatmaId: string, partId: string) => {
    const khatma = loadKhatmaFile().khatmas.find((entry) => entry.id === khatmaId)
    const part = khatma?.parts.find((entry) => entry.id === partId)
    if (!khatma || !part) return null
    return encodeShareCode(KHATMA_CODE_PREFIX, { v: 1, k: khatma.name, n: part.name, f: part.fromPage, t: part.toPage, r: part.read })
  },
  khatmaApply: async (khatmaId: string, code: string) => {
    const raw = decodeShareCode(KHATMA_CODE_PREFIX, code) as { k?: string; n?: string; f?: number; t?: number; r?: number[] } | null
    const parsed = raw ? parsePartCodePayload(raw) : null
    if (!parsed) {
      return { error: 'الكود مش مفهوم. اتأكد إنه اتنسخ كامل.', khatmas: loadKhatmaFile().khatmas }
    }
    const next = saveKhatmaFile(applyPartProgressData(loadKhatmaFile(), khatmaId, parsed))
    return { error: null, khatmas: next.khatmas }
  },

  /* ---------------------------------------------------------- قوائمي */

  playlists: async () => loadPlaylistFile().playlists,
  favorites: async () => loadPlaylistFile().favorites,
  favoriteToggle: async (item: PlaylistItem) => {
    const res = toggleFavoriteData(loadPlaylistFile(), item)
    savePlaylistFile(res.data)
    return { favorites: res.data.favorites, favored: res.favored }
  },
  playlistCreate: async (name: string) => savePlaylistFile(createPlaylistData(loadPlaylistFile(), name)),
  playlistRename: async (id: string, name: string) => savePlaylistFile(renamePlaylistData(loadPlaylistFile(), id, name)),
  playlistDelete: async (id: string) => savePlaylistFile(deletePlaylistData(loadPlaylistFile(), id)),
  playlistAdd: async (id: string, item: PlaylistItem) => savePlaylistFile(addToPlaylistData(loadPlaylistFile(), id, item)),
  playlistRemove: async (id: string, videoId: string) =>
    savePlaylistFile(removeFromPlaylistData(loadPlaylistFile(), id, videoId)),
  playlistMove: async (id: string, videoId: string, direction: -1 | 1) =>
    savePlaylistFile(moveInPlaylistData(loadPlaylistFile(), id, videoId, direction)),
  playlistCode: async (id: string) => {
    const list = loadPlaylistFile().playlists.find((entry) => entry.id === id)
    if (!list) return null
    return encodeShareCode(PLAYLIST_CODE_PREFIX, {
      v: 1,
      n: list.name,
      items: list.items.map((item) => ({
        v: item.videoId,
        t: item.title,
        c: item.channel,
        d: item.durationSeconds,
        a: item.audioUrl ?? undefined,
        p: item.playlistId ?? undefined
      }))
    })
  },
  playlistImport: async (code: string) => {
    const raw = decodeShareCode(PLAYLIST_CODE_PREFIX, code) as { n?: string; items?: Array<Record<string, unknown>> } | null
    if (!raw || typeof raw !== 'object') {
      return { imported: 0, skipped: 0, error: 'الكود مش مفهوم. اتأكد إنه اتنسخ كامل.', playlists: loadPlaylistFile().playlists }
    }
    const parsed = parseImportedPlaylistPayload(raw)
    if (parsed.items.length === 0) {
      return { imported: 0, skipped: parsed.skipped, error: 'الكود ده مفيهوش دروس صالحة.', playlists: loadPlaylistFile().playlists }
    }
    const createdFile = createPlaylistData(loadPlaylistFile(), parsed.name)
    const createdId = createdFile.playlists[0]?.id
    let next = createdFile
    if (createdId) {
      for (const item of parsed.items) next = addToPlaylistData(next, createdId, item)
    }
    savePlaylistFile(next)
    return { imported: parsed.items.length, skipped: parsed.skipped, error: null, playlists: next.playlists }
  },

  /* ------------------------------------------------------- مواضع التشغيل */

  positions: async (): Promise<PlaybackPosition[]> => loadPositions(),
  savePosition: async (position: PlaybackPosition) => {
    savePlaybackPosition(position)
    return { ok: true }
  },
  clearPosition: async (videoId: string) => {
    const list = readJson<PlaybackPosition[]>(POSITIONS_KEY, []).filter((item) => item.videoId !== videoId)
    writeJson(POSITIONS_KEY, list)
    return { ok: true }
  },

  /* --------------------------------------------------------- الإعدادات */

  updateSettings: async (patch: Partial<Settings>): Promise<Settings> => saveSettings(patch),
  chooseFolder: async (..._args: unknown[]): Promise<string | null> => null,
  chooseBinary: async (..._args: unknown[]): Promise<ToolState | null> => null,
  tools: async (): Promise<ToolState> => NO_TOOLS,
  installTool: async (..._args: unknown[]): Promise<ToolState> => {
    throw new Error('الويب مش محتاج محرّك تحميل. الدروس بتتفرّج من مشغل يوتيوب مدمج جوه الصفحة.')
  },

  /* ------------------------------------------------------- التنزيلات */

  jobs: async (..._args: unknown[]) => [],
  startDownload: async (..._args: unknown[]): Promise<never> => {
    throw new Error(NO_DOWNLOADS)
  },
  stopDownload: async (..._args: unknown[]) => ({ ok: true }),
  retryDownload: async (..._args: unknown[]) => ({ ok: true }),
  removeDownload: async (..._args: unknown[]) => ({ ok: true }),
  clearDownloads: async (..._args: unknown[]) => ({ ok: true }),
  reveal: async (..._args: unknown[]) => ({ ok: false }),
  /**
   * الكور بيطلب من القشرة تفتح رابط بره التطبيق (زي رابط مصدر التلاوة).
   * في المتصفح معناها تاب جديد، والموقع نفسه ما بيتنقّلش بعيد.
   */
  openExternal: (url: string): void => {
    if (!/^https?:\/\//i.test(url)) return
    window.open(url, '_blank', 'noopener,noreferrer')
  },

  /* --------------------------------------------------------- التشغيل */

  localMedia: async (..._args: unknown[]): Promise<StreamSource | null> => null,
  streamWithCookies: async (..._args: unknown[]): Promise<StreamSource> => {
    throw new Error('المشغل هنا مدمج من يوتيوب مباشرة، مش محتاج ملف ولا كوكيز.')
  },
  youtubeSignIn: async (..._args: unknown[]) => ({ ok: false }),

  /* -------------------------------------------------------- التحديثات */

  updateState: async (..._args: unknown[]) => ({ status: 'idle' as const, version: null, percent: null, portable: false }),
  checkUpdate: async (..._args: unknown[]) => ({ status: 'idle' as const, version: APP_VERSION, percent: null, portable: false }),
  installUpdate: async (..._args: unknown[]) => ({ ok: false }),
  onUpdate: (_listener: (state: never) => void) => noop(),
  onJobs: (_listener: (jobs: never) => void) => noop(),
  onTools: (_listener: (tools: never) => void) => noop(),
  onToolProgress: (_listener: (progress: never) => void) => noop(),
  onGoBack: (_callback: () => void) => noop(),

  /* ------------------------------------------------------ صور ومشاركة */

  saveImage: async (dataUrl: string, suggestedName: string): Promise<{ ok: boolean; path?: string; reason?: string; error?: string }> => {
    downloadDataUrl(dataUrl, suggestedName || 'sabil.png')
    return { ok: true, path: suggestedName || 'sabil.png' }
  },
  shareImage: async (dataUrl: string, suggestedName: string): Promise<{ ok: boolean; path?: string; reason?: string; error?: string }> => {
    try {
      const blob = await (await fetch(dataUrl)).blob()
      const file = new File([blob], suggestedName || 'sabil.png', { type: blob.type || 'image/png' })
      const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean }
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: 'سبيل' })
        return { ok: true }
      }
    } catch {
      // fall through to a plain download
    }
    downloadDataUrl(dataUrl, suggestedName || 'sabil.png')
    return { ok: true }
  },

  notify: async (title: string, body: string, silent = false): Promise<{ ok: boolean }> => {
    try {
      if (!('Notification' in window)) return { ok: false }
      if (Notification.permission === 'granted') {
        new Notification(title, { body, silent, lang: 'ar' })
        return { ok: true }
      }
      if (Notification.permission === 'default') {
        const permission = await Notification.requestPermission()
        if (permission === 'granted') {
          new Notification(title, { body, silent, lang: 'ar' })
          return { ok: true }
        }
      }
    } catch {
      // notifications are a nicety, never a requirement
    }
    return { ok: false }
  },

  copy: copyToClipboard,

  lessonsIndex: async (): Promise<Array<{ videoId: string; title: string; channel: string; durationSeconds: number | null }>> => {
    const index = await loadIndex()
    const names = new Map(loadChannels().map((entry) => [entry.id, entry.name]))
    const out: Array<{ videoId: string; title: string; channel: string; durationSeconds: number | null }> = []
    for (const [channelId, entry] of Object.entries(index.channels)) {
      for (const lesson of entry.lessons) {
        out.push({
          videoId: lesson.videoId,
          title: lesson.title,
          channel: names.get(channelId) ?? '',
          durationSeconds: lesson.durationSeconds
        })
      }
    }
    return out
  }
}

export type SabilApi = typeof api

export function installSabilApi(): void {
  ;(window as unknown as { sabil: SabilApi }).sabil = api
  const params = new URLSearchParams(window.location.search)
  const asked = params.get('theme')
  const themes = ['dark', 'cream', 'emerald', 'andalus', 'oled', 'sepia', 'system']
  if (asked && themes.includes(asked)) applyThemeLive(asked as Settings['theme'])
  else applyThemeLive(loadSettings().theme)
}

export { extractRssFeedTitle, type JobStatus }
