/**
 * المكتبة على الشاشات الضيقة: بعد ما تختار كتاب، الصفحة بتنزل لمحتواه.
 *
 * القايمة والكارت التعريفي وخانة البحث بياخدوا حوالي ٦٠٠ بكسل فوق النص، فمن
 * غير كده اللي بيختار كتاب بيفضل واقف على القايمة ومش شايف إن حاجة فتحت.
 * النزول بيحصل بس لما يدوس على كتاب من صف الكتب، فمش بيتخانق مع البحث ولا
 * مع تقليب الصفحات جوه الكتاب.
 */
const NARROW = '(max-width: 860px)'
const BOOK_CHIPS = '.chips[aria-label="اختار الكتاب"]'

function scrollableParent(from: Element | null): HTMLElement | null {
  let node = from?.parentElement ?? null
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node)
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 4) return node
    node = node.parentElement
  }
  return null
}

export function mountLibraryScroll(): void {
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as HTMLElement | null
      if (!target?.closest(BOOK_CHIPS)) return
      if (!window.matchMedia(NARROW).matches) return
      // The book renders on the next paint; scroll once it is there.
      window.setTimeout(() => {
        const anchor =
          document.querySelector('.library-book-banner') ?? document.querySelector('.library-results')
        if (!anchor) return
        const scroller = scrollableParent(anchor)
        const box = scroller ? scroller.getBoundingClientRect() : { top: 0 }
        const offset = anchor.getBoundingClientRect().top - box.top + (scroller?.scrollTop ?? 0) - 8
        const top = Math.max(0, offset)
        if (scroller) scroller.scrollTo({ top, behavior: 'smooth' })
        else window.scrollTo({ top, behavior: 'smooth' })
      }, 140)
    },
    true
  )
}
