/**
 * Installable, offline, and updatable.
 *
 * The service worker keeps the shell and the published text on the device, so
 * the app opens with no network. When a new build is deployed the new worker
 * waits instead of taking over mid-read: the app shows «تحديث متاح» and the
 * reader decides when to reload.
 */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferredInstall: InstallEvent | null = null

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  )
}

export function isIos(): boolean {
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function canInstall(): boolean {
  return deferredInstall !== null
}

export async function promptInstall(): Promise<boolean> {
  if (!deferredInstall) return false
  const event = deferredInstall
  deferredInstall = null
  delete document.documentElement.dataset.installable
  await event.prompt()
  const choice = await event.userChoice
  return choice.outcome === 'accepted'
}

export function watchInstall(onChange: () => void): () => void {
  const captured = (event: Event): void => {
    event.preventDefault()
    deferredInstall = event as InstallEvent
    document.documentElement.dataset.installable = '1'
    onChange()
  }
  const installed = (): void => {
    deferredInstall = null
    delete document.documentElement.dataset.installable
    onChange()
  }
  window.addEventListener('beforeinstallprompt', captured)
  window.addEventListener('appinstalled', installed)
  return () => {
    window.removeEventListener('beforeinstallprompt', captured)
    window.removeEventListener('appinstalled', installed)
  }
}

/** Register the worker and tell the app when a new build is waiting. */
export function startServiceWorker(onUpdateReady: () => void): () => void {
  if (!('serviceWorker' in navigator) || window.location.protocol !== 'https:') return () => undefined
  let registration: ServiceWorkerRegistration | null = null
  let reloading = false

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Only after he taps «حدّث»: a first install must not reload under him.
    if (!reloading) return
    window.location.reload()
  })

  const watch = (reg: ServiceWorkerRegistration): void => {
    if (reg.waiting && navigator.serviceWorker.controller) onUpdateReady()
    reg.addEventListener('updatefound', () => {
      const fresh = reg.installing
      if (!fresh) return
      fresh.addEventListener('statechange', () => {
        if (fresh.state === 'installed' && navigator.serviceWorker.controller) onUpdateReady()
      })
    })
  }

  const base = import.meta.env.BASE_URL
  void navigator.serviceWorker
    .register(`${base}sw.js`, { scope: base })
    .then((reg) => {
      registration = reg
      watch(reg)
    })
    .catch(() => undefined)

  // Coming back to the app is the natural moment to look for a new build.
  const onVisible = (): void => {
    if (!document.hidden) void registration?.update().catch(() => undefined)
  }
  document.addEventListener('visibilitychange', onVisible)

  return () => {
    document.removeEventListener('visibilitychange', onVisible)
    reloading = true
    void registration?.waiting?.postMessage({ type: 'SKIP_WAITING' })
  }
}

export function applyUpdate(): void {
  void navigator.serviceWorker
    .getRegistration()
    .then((reg) => {
      reg?.waiting?.postMessage({ type: 'SKIP_WAITING' })
      // If there is no waiting worker for any reason, a reload is still right.
      window.setTimeout(() => window.location.reload(), 600)
    })
    .catch(() => window.location.reload())
}
