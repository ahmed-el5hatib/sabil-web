/**
 * Every screen is a real address.
 *
 * The desktop window has no address bar, so its tabs are state. A browser does
 * have one, and a link is only worth sending to someone if it lands on the same
 * screen: so each tab is a path (/mushaf, /salati, /podcast) and a sheikh's own
 * page is /podcast/<sheikh>. A reload, a share and the browser's own back
 * button all work without any server, because GitHub Pages serves the shell for
 * every path.
 */

export type Tab =
  | 'home'
  | 'salati'
  | 'mushaf'
  | 'tilawat'
  | 'radio'
  | 'ibtihalat'
  | 'lessons'
  | 'wird'
  | 'adhkar'
  | 'playlists'
  | 'khatma'
  | 'duas'
  | 'library'
  | 'sources'
  | 'settings'

export const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'lessons', label: 'بودكاست' },
  { id: 'home', label: 'الرئيسية' },
  { id: 'salati', label: 'صلاتي' },
  { id: 'mushaf', label: 'المصحف' },
  { id: 'tilawat', label: 'التلاوات' },
  { id: 'radio', label: 'إذاعة القرآن' },
  { id: 'ibtihalat', label: 'ابتهالات' },
  { id: 'wird', label: 'وردي' },
  { id: 'adhkar', label: 'أذكاري' },
  { id: 'playlists', label: 'قوائمي' },
  { id: 'khatma', label: 'ختمة' },
  { id: 'duas', label: 'دعاء' },
  { id: 'library', label: 'المكتبة' },
  { id: 'sources', label: 'المصادر' },
  { id: 'settings', label: 'الإعدادات' }
]

const VALID_TABS = new Set<string>(TABS.map((tab) => tab.id))

const BASE = import.meta.env.BASE_URL

export interface Route {
  tab: Tab
  /** A sheikh's page under /podcast/<sheikh>, or null for the list. */
  sheikh: string | null
  /** ?sub=report on صلاتي, the way the phone build's deep links work. */
  sub: string | null
  /** ?page=42 on المصحف: a link that opens the page it was copied from. */
  page: number | null
}

function pathSegments(): string[] {
  let path = window.location.pathname
  const base = BASE.endsWith('/') ? BASE : `${BASE}/`
  if (path.startsWith(base)) path = path.slice(base.length)
  else if (path === base.replace(/\/$/, '')) path = ''
  return path
    .split('/')
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part)
      } catch {
        return part
      }
    })
}

export function readRoute(): Route {
  const query = new URLSearchParams(window.location.search)
  const sub = query.get('sub')
  const rawPage = Number(query.get('page'))
  const page = Number.isFinite(rawPage) && rawPage >= 1 && rawPage <= 604 ? Math.round(rawPage) : null
  const segments = pathSegments()
  // Old links (and the address bar before this change) used ?tab=.
  const first = segments[0] ?? query.get('tab') ?? ''
  if (!first) return { tab: 'lessons', sheikh: null, sub, page }
  if (first === 'podcast' || first === 'lessons') {
    return { tab: 'lessons', sheikh: segments[1] ?? query.get('sheikh') ?? null, sub, page: null }
  }
  return VALID_TABS.has(first) ? { tab: first as Tab, sheikh: null, sub, page } : { tab: 'lessons', sheikh: null, sub: null, page: null }
}

export function urlFor(tab: Tab, opts: { sheikh?: string | null; sub?: string | null; page?: number | null } = {}): string {
  const base = BASE.endsWith('/') ? BASE : `${BASE}/`
  const path = tab === 'lessons' ? (opts.sheikh ? `podcast/${opts.sheikh}` : 'podcast') : tab
  const query = opts.sub ? `?sub=${encodeURIComponent(opts.sub)}` : opts.page ? `?page=${opts.page}` : ''
  return `${base}${path}${query}`
}
