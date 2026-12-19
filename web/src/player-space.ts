/**
 * The player is fixed to the bottom of the window, so it does not take any
 * space in the page. The page reserved a flat 104px for it — but the player is
 * a 16:9 video stage plus its controls, which is 351px on a 360px screen. The
 * last 250px of every screen could not be scrolled out from under it.
 *
 * So the player measures itself and publishes its height as --player-h, and the
 * page reserves exactly that plus a gap. Nothing else has to know the player's
 * internals, and a compact player reserves less on its own.
 */
export function mountPlayerSpace(): () => void {
  const root = document.documentElement
  let observer: ResizeObserver | null = null

  const track = (): void => {
    const shell = document.querySelector('.player-shell')
    if (!shell) {
      root.style.setProperty('--player-h', '0px')
      observer?.disconnect()
      observer = null
      return
    }
    if (!observer) {
      observer = new ResizeObserver(() => {
        const height = shell.getBoundingClientRect().height
        root.style.setProperty('--player-h', `${Math.round(height)}px`)
      })
      observer.observe(shell)
    }
    root.style.setProperty('--player-h', `${Math.round(shell.getBoundingClientRect().height)}px`)
  }

  track()
  const mutations = new MutationObserver(track)
  mutations.observe(document.body, { childList: true, subtree: true })

  return () => {
    mutations.disconnect()
    observer?.disconnect()
  }
}
