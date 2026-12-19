/**
 * الحوارات على الويب: الكور بينقل التركيز جوه الحوار (dialog-focus.ts)، لكن
 * عنصر الغلاف نفسه بيطلع من غير role="dialog" ومن غير aria-modal، فقارئ
 * الشاشة مش عارف إن فيه حوار مفتوح ولا إن اللي وراه مش متاح.
 *
 * الملف ده بيحط السمتين على أي غلاف حوار بيظهر، وبيسمّيه بالعنوان اللي جواه
 * (aria-labelledby) لو فيه عنوان. مابيلمسش التركيز ولا الترتيب — ده شغل الكور.
 */
const BACKDROPS = '.search-backdrop, .modal-backdrop, .sheet-backdrop'

function labelFor(backdrop: HTMLElement): void {
  if (backdrop.getAttribute('aria-label') || backdrop.getAttribute('aria-labelledby')) return
  const heading = backdrop.querySelector('h1, h2, h3, [role="heading"]')
  if (heading) {
    if (!heading.id) heading.id = `dlg-title-${Math.random().toString(36).slice(2, 8)}`
    backdrop.setAttribute('aria-labelledby', heading.id)
    return
  }
  const text = backdrop.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40)
  if (text) backdrop.setAttribute('aria-label', text)
}

function stamp(root: ParentNode = document): void {
  for (const node of root.querySelectorAll<HTMLElement>(BACKDROPS)) {
    if (!node.hasAttribute('role')) node.setAttribute('role', 'dialog')
    node.setAttribute('aria-modal', 'true')
    labelFor(node)
  }
}

export function mountDialogA11y(): () => void {
  stamp()
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof HTMLElement) {
          if (node.matches(BACKDROPS)) {
            if (!node.hasAttribute('role')) node.setAttribute('role', 'dialog')
            node.setAttribute('aria-modal', 'true')
            labelFor(node)
          } else {
            stamp(node)
          }
        }
      }
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}
