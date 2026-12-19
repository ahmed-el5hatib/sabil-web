#!/usr/bin/env node
/**
 * NOTICE.md is generated, not hand-written.
 *
 * The canonical list of every third-party thing Sabil ships is
 * docs/third-party-sources.json: one entry per component with the licence that
 * was read from the source, its URL, how each build gets it, the Arabic
 * attribution line, and — where it is missing — exactly what is missing. This
 * script renders the web build's NOTICE from it, so the notice can never drift
 * from the list or quietly upgrade an unverified licence into a claim.
 *
 *   node scripts/generate-notice.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const list = JSON.parse(readFileSync(join(root, 'docs/third-party-sources.json'), 'utf8'))

const NOT_VERIFIED = /NOT VERIFIED/i

function statusLine(item) {
  const v = item.verified ?? {}
  const state = String(v.status ?? '')
  if (NOT_VERIFIED.test(state)) return `**الحالة: غير متحقّق.** ${v.missing ?? ''}`.trim()
  if (NOT_VERIFIED.test(state) || /NOT VERIFIED/i.test(v.missing ?? '')) {
    return `**الحالة: ${state}.** ${v.missing ?? ''}`.trim()
  }
  if (v.missing) return `**الحالة: ${state}.** ناقص: ${v.missing}`
  return `**الحالة: ${state}.**`
}

const rows = list.components
  .filter((item) => (item.distribution?.web ?? 'not used') !== 'not used')
  .map((item) => {
    const lines = [`### ${item.component}`, '']
    lines.push(`- الاستخدام: ${item.used_for}`)
    lines.push(`- الترخيص: ${item.licence}`)
    if (item.licence_url) lines.push(`- نص الترخيص: ${item.licence_url}`)
    if (item.source_url) lines.push(`- المصدر: ${item.source_url}`)
    lines.push(`- طريقة الوصول في نسخة الويب: ${item.distribution.web}`)
    if (item.attribution_text_ar) lines.push(`- الإسناد المطلوب: ${item.attribution_text_ar}`)
    if (item.bundled_licence_file) lines.push(`- نص الرخصة مرفق في الموقع: \`web/public/${item.bundled_licence_file}\``)
    if (item.change_notice) lines.push(`- التغييرات: ${item.change_notice}`)
    if (item.sharealike) lines.push('- ملاحظة: المادة دي عليها شرط مشاركة بالمثل (ShareAlike).')
    lines.push(`- ${statusLine(item)}`)
    return lines.join('\n')
  })

const doc = `# NOTICE

الملف ده **بيتولّد آلياً** من \`docs/third-party-sources.json\` بالأمر
\`node scripts/generate-notice.mjs\` — متعدّلوش بإيد. القائمة دي هي المرجع الواحد
لكل حاجة من طرف تالت بتتشحن في سبيل، وكل ترخيص فيها اتقري من مصدره بتاريخ
${list.generated}. اللي مش متحقّق مكتوب إنه مش متحقّق، وما بنكتبش ترخيص من عندنا.

## كود التطبيق
${list.app_code.licence} — حقوق ${list.app_code.holder}. ${list.app_code.note}

رخصة MIT بتغطي كود التطبيق بس. الأصول اللي تحت (الخطوط، النص القرآني، نصوص
المكتبة، الصوت) لكل واحدة ترخيصها المكتوب في قسمها، ورخصة MIT مش بتغطيها.

## المكوّنات اللي بتتشحن في نسخة الويب
${rows.join('\n\n')}

## مخاطر مفتوحة
${list.open_risks.map((risk) => `- ${risk}`).join('\n')}

## خطوط صفحة المصحف (QCF4)
خطوط QCF4 **مش بتتشحن مع التطبيق**: بتتجاب وقت التشغيل من jsDelivr وبيخزّنها
service worker. مفيش أي إذن مكتوب من مجمع الملك فهد، والقائمة بتسجّل ده صريح.
`

writeFileSync(join(root, 'NOTICE.md'), doc)
console.log(`NOTICE.md written: ${rows.length} components, ${list.open_risks.length} open risks`)
