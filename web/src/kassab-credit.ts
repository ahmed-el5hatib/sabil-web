/**
 * نسبة صوت أحمد كاسب.
 *
 * استضافة way2quran بتسمح بالبث من عندها بشرط نسبة ظاهرة ولينك لصفحة القارئ.
 * الكارت اللي في القايمة والمشغّل ملك الكور، فالنسبة بتتحقن هنا: سطر صغير تحت
 * اسمه في القايمة، وسطر في المشغّل وقت ما بيشتغل هو. مابيتكرّرش، وبيتشال
 * لوحده لو العنصر اتغيّر.
 */
import { KASEB_CREDIT, KASEB_PAGE } from './api'

const NAME = 'أحمد كاسب'

function creditLine(): HTMLElement {
  const line = document.createElement('span')
  line.className = 'kassab-credit'
  line.textContent = `${KASEB_CREDIT} · `
  const link = document.createElement('a')
  link.href = KASEB_PAGE
  link.target = '_blank'
  link.rel = 'noreferrer noopener'
  link.textContent = 'افتح صفحته'
  line.append(link)
  return line
}

function stamp(): void {
  // في القايمة: تحت زرار القارئ مباشرة.
  for (const button of document.querySelectorAll<HTMLElement>('.tilawat-reciters button')) {
    if (!button.textContent?.includes(NAME)) continue
    const next = button.nextElementSibling
    if (next?.classList.contains('kassab-credit')) continue
    const line = creditLine()
    line.classList.add('kassab-credit-row')
    button.insertAdjacentElement('afterend', line)
  }

  // في المشغّل: تحت اسم القارئ، وبيتشال لما يتغيّر.
  const bar = document.querySelector('.player-shell')
  const playingHim = Boolean(bar?.textContent?.includes(NAME))
  const existing = bar?.querySelector('.kassab-credit')
  if (playingHim && bar && !existing) bar.append(creditLine())
  if (!playingHim && existing) existing.remove()
}

export function mountKassabCredit(): () => void {
  stamp()
  const observer = new MutationObserver(() => stamp())
  observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  return () => observer.disconnect()
}
