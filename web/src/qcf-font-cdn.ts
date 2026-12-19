/**
 * خطوط QCF4: لو jsDelivr رفض الملف، بنجيبه من GitHub مباشرة.
 *
 * مستودع الخطوط أكبر من حد الـ٥٠ ميجا اللي jsDelivr بيسمح بيه، فبعض الملفات
 * بترجع 403 «Package size exceeded the configured limit» — عندنا كده خط
 * الصفحة رقم ٤٥، يعني ١٢ صفحة (٥٧٣–٥٨٤) كانت بتفضل على «بيتفتح…» للأبد.
 * raw.githubusercontent.com بيخدم نفس الملفات وبيسمح للـCORS، فبنستخدمه
 * كخطة بديلة بس: الطلب الأول بيروح لـjsDelivr زي ما هو، ولو فشل بنعيده من
 * GitHub. الحل الصح إن الكور يثبّت نسخة (tag) أو يغيّر المصدر نفسه.
 */
const CDN = 'https://cdn.jsdelivr.net/gh/MohamadHajjRabee/quran-qcf4@main/fonts-woff2/'
const MIRROR = 'https://raw.githubusercontent.com/MohamadHajjRabee/quran-qcf4/main/fonts-woff2/'

export function installQcfFontFallback(): void {
  const original = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === 'string' ? input : input instanceof Request ? input.url : String(input)
    if (!url.startsWith(CDN)) return original(input, init)
    try {
      const response = await original(input, init)
      if (response.ok) return response
    } catch {
      // A dead connection is the same problem: try the mirror.
    }
    return original(MIRROR + url.slice(CDN.length), init)
  }
}
