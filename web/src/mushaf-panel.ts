/**
 * التباعد بين سطور المصحف — محور الويب بس.
 *
 * الكور بيظبط حجم الخط على مقاس الصفحة، فالهوا اللي بين السطور حاجة زيادة
 * بيقدّمها الويب. المكان الطبيعي ليها جوه لوحة إعدادات المصحف بتاعة الكور،
 * جنب «حجم الخط» و«التشكيل»، عشان تبان من نفس العيلة. اللوحة دي بترسمها
 * الكور، فبنضيف الصف بتاعنا بعد رسمها بدل ما نعدّل الكور نفسه.
 */
const KEY = 'sabil.web.mushaf-lh'
const VALUES = [1, 1.15, 1.3]
const LABELS = ['١', '٢', '٣']
const ROW_CLASS = 'web-lh-row'

export function readLineHeight(): number {
  const stored = Number(window.localStorage.getItem(KEY))
  return VALUES.includes(stored) ? stored : 1
}

export function applyLineHeight(value: number): void {
  document.documentElement.style.setProperty('--mushaf-lh', String(value))
  try {
    window.localStorage.setItem(KEY, String(value))
  } catch {
    // A browser with storage off still gets the spacing for this visit.
  }
}

function buildRow(): HTMLDivElement {
  const row = document.createElement('div')
  row.className = `mushaf-size-row ${ROW_CLASS}`

  const label = document.createElement('span')
  label.className = 'muted small'
  label.textContent = 'تباعد'

  const chips = document.createElement('div')
  chips.className = 'chips'

  const paint = (): void => {
    const current = readLineHeight()
    Array.from(chips.children).forEach((chip, index) => {
      chip.classList.toggle('active', VALUES[index] === current)
    })
  }

  VALUES.forEach((value, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'chip'
    button.textContent = LABELS[index]
    button.setAttribute('aria-label', `تباعد السطور ${LABELS[index]}`)
    button.addEventListener('click', () => {
      applyLineHeight(value)
      paint()
    })
    chips.appendChild(button)
  })

  paint()
  row.append(label, chips)
  return row
}

/** يحط صف التباعد جوه لوحة إعدادات المصحف كل مرة تتفتح. */
export function mountSpacingRow(): void {
  const ensure = (): void => {
    const sheet = document.querySelector('.mushaf-settings-sheet')
    if (!sheet || sheet.querySelector(`.${ROW_CLASS}`)) return
    const rows = sheet.querySelectorAll('.mushaf-size-row')
    const anchor = rows[rows.length - 1]
    if (!anchor) return
    anchor.after(buildRow())
  }
  ensure()
  new MutationObserver(ensure).observe(document.body, { childList: true, subtree: true })
}
