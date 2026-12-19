/**
 * صفحة QCF4 على شاشة ضيقة: بتتحط جوه العرض بدل ما تتقص من الجناب.
 *
 * الكور بيحسب مقاس خط الصفحة من الارتفاع بس (١٥ سطر يملاوا الشاشة). على
 * الديسكتوب العرض بيستحمل، وعلى الموبايل الصفحة المطبوعة أعرض من الشاشة،
 * فالسطور الأولى والآخرة بتتقص من اليمين والشمال.
 *
 * هنا بنقيس عرض الرسمة الحقيقي بالملي ونصغّر الخط بالقدر اللي يخليها تدخل
 * في عرض الصفحة. القياس بيتكرر لأن العرض مش خط مستقيم في حجم الخط (في
 * هوامش ثابتة حواليه). الكور بيفضل هو اللي بيحدد المقاس الأساسي؛ إحنا
 * بنقصّه بس لما يخرج عن الشاشة، وعلى الشاشات العريضة مبنلمسش حاجة.
 */
const NARROW = '(max-width: 860px)'

let applying = false

/** عرض الرسمة الحقيقي: أبعد كلمة يمين وشمال، مش عرض الصندوق. */
function contentWidth(page: HTMLElement): number {
  let min = Infinity
  let max = -Infinity
  for (const node of page.querySelectorAll<HTMLElement>('*')) {
    const rect = node.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) continue
    if (rect.left < min) min = rect.left
    if (rect.right > max) max = rect.right
  }
  return max > min ? max - min : 0
}

function fitOne(page: HTMLElement): void {
  const box = page.getBoundingClientRect()
  if (box.width < 100) return
  const inline = Number.parseFloat(page.style.fontSize)
  if (!Number.isFinite(inline) || inline <= 0) return

  const available = box.width - 6
  let size = inline
  for (let pass = 0; pass < 3; pass += 1) {
    page.style.setProperty('--qcf-size', `${size.toFixed(2)}px`)
    const width = contentWidth(page)
    if (!width) return
    if (width <= available + 0.5) break
    size = Math.max(8, size * (available / width))
  }
  const next = `${size.toFixed(2)}px`
  if (page.style.getPropertyValue('--qcf-size').trim() !== next) page.style.setProperty('--qcf-size', next)
  page.classList.add('qcf-fitted')
}

function apply(): void {
  const narrow = window.matchMedia(NARROW).matches
  for (const page of document.querySelectorAll<HTMLElement>('.qcf-page')) {
    if (!narrow) {
      page.style.removeProperty('--qcf-size')
      page.classList.remove('qcf-fitted')
      continue
    }
    fitOne(page)
  }
}

export function mountQcfFit(): void {
  let queued = 0
  const run = (): void => {
    queued = 0
    applying = true
    try {
      apply()
    } finally {
      applying = false
    }
  }
  const schedule = (): void => {
    if (applying || queued) return
    queued = window.requestAnimationFrame(run)
  }
  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class']
  })
  window.addEventListener('resize', schedule)
  schedule()
}
