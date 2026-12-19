/**
 * iOS Safari only lets a page start audio inside a gesture, and only for an
 * element it has already unlocked. Touching the page once unlocks a silent
 * buffer, so a later tap on «التالي» or a radio stream starts on its own.
 */
let unlocked = false

// 100 ms of 8 kHz silence: a real, decodable clip, because a stub data URI is
// rejected by the decoder and would leave the page locked for later taps.
const SILENT = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='

let probe: HTMLAudioElement | null = null

export function unlockAudio(): void {
  if (unlocked) return
  unlocked = true
  try {
    probe = probe ?? new Audio(SILENT)
    probe.muted = true
    void probe.play().then(
      () => {
        probe?.pause()
      },
      () => {
        // The gesture was not enough; the next tap tries again.
        unlocked = false
      }
    )
  } catch {
    unlocked = false
  }
}

export function installAudioUnlock(): () => void {
  const once = (): void => unlockAudio()
  const options: AddEventListenerOptions = { once: true, passive: true }
  window.addEventListener('pointerdown', once, options)
  window.addEventListener('touchend', once, options)
  window.addEventListener('keydown', once, options)
  return () => {
    window.removeEventListener('pointerdown', once)
    window.removeEventListener('touchend', once)
    window.removeEventListener('keydown', once)
  }
}
