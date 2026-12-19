/**
 * The lesson index the site ships with.
 *
 * A browser cannot list a YouTube channel: youtube.com answers no CORS header,
 * so the page is not allowed to read it. The desktop app gets around that with
 * yt-dlp on the machine; the phone with a native HTTP client. A static site has
 * neither, so the listing is built on GitHub's servers (scripts/build-lessons.mjs,
 * daily) and published as one JSON file next to the site. Everything the app
 * does with it afterwards is local.
 */
import type { Lesson } from '@core/src/shared/types'

export interface ChannelIndexEntry {
  lessons: Lesson[]
  total: number | null
  hasMore: boolean
  fetchedAt: number | null
}

export interface SabilIndex {
  builtAt: number
  channels: Record<string, ChannelIndexEntry>
  series: Record<string, Lesson[]>
  ibtihal: Record<string, Lesson[]>
  /** live radio channel id → the YouTube channel id its stream runs on */
  live: Record<string, string>
  /** playlist id → a video id from it, so a series has a picture */
  thumbs: Record<string, string>
  rss: Record<string, Lesson[]>
  archive: Record<string, Lesson[]>
}

const EMPTY: SabilIndex = {
  builtAt: 0,
  channels: {},
  series: {},
  ibtihal: {},
  live: {},
  thumbs: {},
  rss: {},
  archive: {}
}

// A sheikh's page lives at /podcast/<name>, so a relative path would look for
// the index inside that folder. Everything the site ships with is found from
// the site root instead.
const BASE = import.meta.env.BASE_URL

let cached: SabilIndex | null = null
let pending: Promise<SabilIndex> | null = null

export function loadIndex(): Promise<SabilIndex> {
  if (cached) return Promise.resolve(cached)
  if (!pending) {
    pending = fetch(`${BASE}data/index.json`, { cache: 'no-cache' })
      .then((res) => (res.ok ? (res.json() as Promise<SabilIndex>) : EMPTY))
      .then((json) => {
        cached = { ...EMPTY, ...json }
        return cached
      })
      .catch(() => {
        cached = EMPTY
        return EMPTY
      })
      .finally(() => {
        pending = null
      })
  }
  return pending
}

export function indexBuiltAt(): number {
  return cached?.builtAt ?? 0
}
