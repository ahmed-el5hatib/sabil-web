#!/usr/bin/env node
/**
 * Builds the lesson index the site publishes.
 *
 * A page in a browser is not allowed to read youtube.com (no CORS header), and
 * a static site has no server to ask. So the listing is read here, on GitHub's
 * runners, from the same public pages the desktop app reads — then written as
 * one JSON file the site fetches. A daily workflow rebuilds it, so a new lesson
 * shows up within a day without anything running on his machine.
 *
 *   node scripts/build-lessons.mjs                 # writes web/public/data/index.json
 *   node scripts/build-lessons.mjs --only lessons  # skip series/ibtihal while testing
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

const HERE = new URL('..', import.meta.url)
const OUT = new URL('web/public/data/index.json', HERE)
const CHANNEL_LIMIT = 40
const SERIES_LIMIT = 120
const IBtIHAL_LIMIT = 80

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

async function get(url, attempts = 3) {
  let lastError = null
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 25_000)
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': UA,
          'Accept-Language': 'ar,en;q=0.8',
          Cookie: 'CONSENT=YES+1; SOCS=CAI'
        }
      })
      clearTimeout(timer)
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
      return await response.text()
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)))
    }
  }
  throw lastError
}

function findInitialData(html) {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = ']
  for (const marker of markers) {
    const start = html.indexOf(marker)
    if (start === -1) continue
    const from = html.indexOf('{', start)
    if (from === -1) continue
    let depth = 0
    let inString = false
    let escaped = false
    for (let i = from; i < html.length; i++) {
      const char = html[i]
      if (inString) {
        if (escaped) escaped = false
        else if (char === '\\') escaped = true
        else if (char === '"') inString = false
        continue
      }
      if (char === '"') inString = true
      else if (char === '{') depth++
      else if (char === '}') {
        depth--
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(from, i + 1))
          } catch {
            break
          }
        }
      }
    }
  }
  return null
}

function textOf(value) {
  if (!value || typeof value !== 'object') return ''
  if (typeof value.simpleText === 'string') return value.simpleText
  if (Array.isArray(value.runs)) return value.runs.map((run) => run?.text ?? '').join('')
  if (typeof value.content === 'string') return value.content
  return ''
}

function parseDuration(label) {
  const clean = String(label ?? '')
    .trim()
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
  if (!/^\d+(:\d+)+$/.test(clean)) return null
  const parts = clean.split(':').map(Number)
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  return null
}

/** Walks the page tree and pulls every video it can see, in page order. */
function collectVideos(node, out, seen) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectVideos(item, out, seen)
    return
  }

  const renderer =
    node.videoRenderer ?? node.gridVideoRenderer ?? node.playlistVideoRenderer ?? node.reelItemRenderer ?? null
  if (renderer && typeof renderer.videoId === 'string') {
    const id = renderer.videoId
    if (!seen.has(id)) {
      seen.add(id)
      out.push({
        videoId: id,
        title: textOf(renderer.title).trim() || id,
        durationSeconds: parseDuration(textOf(renderer.lengthText)) ?? parseDuration(renderer.lengthSeconds ? `${Math.floor(Number(renderer.lengthSeconds) / 60)}:${String(Number(renderer.lengthSeconds) % 60).padStart(2, '0')}` : '')
      })
    }
  }

  // The newer lockup card (channel videos, search, shelves).
  const lock = node.lockupViewModel ?? (node.contentId ? node : null)
  if (lock && typeof lock.contentId === 'string' && lock.contentId.length === 11) {
    const id = lock.contentId
    if (!seen.has(id)) {
      const meta = lock.metadata?.lockupMetadataViewModel
      const title = meta?.title?.content ?? ''
      const overlays = lock.contentImage?.thumbnailViewModel?.overlays ?? []
      let duration = null
      for (const overlay of overlays) {
        const badge = overlay?.thumbnailBottomOverlayViewModel?.badges?.[0]?.thumbnailBadgeViewModel?.text
        const parsed = parseDuration(badge)
        if (parsed) duration = parsed
      }
      if (title) {
        seen.add(id)
        out.push({ videoId: id, title, durationSeconds: duration })
      }
    }
  }

  for (const key of Object.keys(node)) collectVideos(node[key], out, seen)
}

function videosFromHtml(html, limit) {
  const data = findInitialData(html)
  const out = []
  if (data) collectVideos(data, out, new Set())
  return out
    .filter((video) => video.videoId && video.title && video.title !== video.videoId)
    .slice(0, limit)
    .map((video) => ({
      videoId: video.videoId,
      title: video.title,
      durationSeconds: video.durationSeconds ?? null,
      url: `https://www.youtube.com/watch?v=${video.videoId}`
    }))
}

async function channelIdFromHandle(handle) {
  const clean = String(handle ?? '').replace(/^@/, '')
  if (!clean) return null
  try {
    const html = await get(`https://www.youtube.com/@${encodeURIComponent(clean)}`)
    const match = /"channelId":"(UC[\w-]{20,})"/.exec(html) ?? /channel\/(UC[\w-]{20,})/.exec(html)
    return match?.[1] ?? null
  } catch {
    return null
  }
}

async function channelLessons(channelId, limit = CHANNEL_LIMIT) {
  const html = await get(`https://www.youtube.com/channel/${channelId}/videos`)
  return videosFromHtml(html, limit)
}

async function playlistLessons(playlistId, limit = SERIES_LIMIT) {
  const html = await get(`https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`)
  return videosFromHtml(html, limit)
}

async function main() {
  const args = process.argv.slice(2)
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null

  const channelsJson = JSON.parse(await readFile(new URL('core/src/shared/content/channels.json', HERE), 'utf8'))
  const seriesJson = JSON.parse(await readFile(new URL('core/src/shared/content/series.json', HERE), 'utf8'))
  const radioSource = await readFile(new URL('core/src/shared/radio.ts', HERE), 'utf8')
  const ibtihalSource = await readFile(new URL('core/src/shared/ibtihalat.ts', HERE), 'utf8')

  const index = {
    builtAt: Date.now(),
    channels: {},
    series: {},
    ibtihal: {},
    live: {},
    thumbs: {},
    rss: {},
    archive: {}
  }

  /* ------------------------------------------------------------ channels */
  const seeds = (channelsJson.channels ?? []).filter((channel) => channel.channelId && channel.kind !== 'recitation')
  console.log(`channels: ${seeds.length}`)
  for (const seed of seeds) {
    try {
      const lessons = await channelLessons(seed.channelId)
      index.channels[seed.id] = {
        lessons,
        total: lessons.length,
        hasMore: false,
        fetchedAt: Date.now()
      }
      console.log(`  ${seed.id}: ${lessons.length}`)
    } catch (error) {
      index.channels[seed.id] = { lessons: [], total: null, hasMore: false, fetchedAt: Date.now() }
      console.warn(`  ${seed.id}: failed (${error.message})`)
    }
  }

  /* -------------------------------------------------------------- series */
  if (only !== 'lessons') {
    const series = (seriesJson.series ?? []).filter((entry) => entry.playlistId)
    console.log(`series: ${series.length}`)
    for (const entry of series) {
      try {
        const lessons = await playlistLessons(entry.playlistId)
        if (lessons.length > 0) {
          index.series[entry.playlistId] = lessons
          index.thumbs[entry.playlistId] = lessons[0].videoId
          console.log(`  ${entry.playlistId}: ${lessons.length}`)
        }
      } catch (error) {
        console.warn(`  ${entry.playlistId}: failed (${error.message})`)
      }
    }

    /* ------------------------------------------------------------ ibtihal */
    const sources = [...ibtihalSource.matchAll(/id:\s*'([^']+)'[\s\S]{0,400}?handle:\s*'([^']+)'/g)].map((match) => ({
      id: match[1],
      handle: match[2]
    }))
    console.log(`ibtihal sources: ${sources.length}`)
    for (const source of sources) {
      const channelId = await channelIdFromHandle(source.handle)
      if (!channelId) {
        console.warn(`  ${source.id}: handle not resolved`)
        continue
      }
      try {
        index.ibtihal[source.id] = await channelLessons(channelId, IBtIHAL_LIMIT)
        console.log(`  ${source.id}: ${index.ibtihal[source.id].length}`)
      } catch (error) {
        console.warn(`  ${source.id}: failed (${error.message})`)
      }
    }

    /* --------------------------------------------------------------- live */
    const liveBlocks = [...radioSource.matchAll(/id:\s*'([^']+)'[\s\S]{0,200}?handle:\s*'(@[^']+)'/g)]
    console.log(`live radio: ${liveBlocks.length}`)
    for (const [, id, handle] of liveBlocks) {
      const channelId = await channelIdFromHandle(handle)
      if (channelId) index.live[id] = channelId
      console.log(`  ${id}: ${channelId ?? 'not resolved'}`)
    }
  }

  await mkdir(dirname(new URL(OUT).pathname), { recursive: true })
  await writeFile(OUT, `${JSON.stringify(index)}\n`)
  const channelCount = Object.values(index.channels).reduce((sum, entry) => sum + entry.lessons.length, 0)
  console.log(
    `wrote ${OUT.pathname}: ${channelCount} channel lessons, ${Object.keys(index.series).length} series, ${Object.keys(index.ibtihal).length} ibtihal, ${Object.keys(index.live).length} live`
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
