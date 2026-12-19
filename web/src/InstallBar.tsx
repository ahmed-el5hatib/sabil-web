/**
 * Two small strips under the header: «تحديث متاح» when a new build is waiting,
 * and «ثبّت سبيل» when the browser says the app can go on the home screen.
 * On iOS there is no install event, so the strip explains the Share menu instead.
 */
import { useEffect, useState } from 'react'
import { applyUpdate, canInstall, isIos, isStandalone, promptInstall, watchInstall } from './pwa'

const HIDDEN_KEY = 'sabil.installHintHidden'

export default function InstallBar({
  updateReady,
  onInstalled
}: {
  updateReady: boolean
  onInstalled?: () => void
}): React.JSX.Element | null {
  const [installable, setInstallable] = useState(false)
  const [hidden, setHidden] = useState(() => {
    try {
      return window.localStorage.getItem(HIDDEN_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    const sync = (): void => setInstallable(canInstall())
    sync()
    return watchInstall(sync)
  }, [])

  if (updateReady) {
    return (
      <div className="pwa-bar update" role="status">
        <span>تحديث متاح — النسخة الجديدة جاهزة.</span>
        <button type="button" className="pwa-action" onClick={applyUpdate}>
          حدّث
        </button>
      </div>
    )
  }

  if (isStandalone() || hidden) return null

  const iosHint = !installable && isIos()
  if (!installable && !iosHint) return null

  const dismiss = (): void => {
    setHidden(true)
    try {
      window.localStorage.setItem(HIDDEN_KEY, '1')
    } catch {
      // private mode: the strip simply comes back next visit
    }
  }

  return (
    <div className="pwa-bar" role="status">
      <span>
        {iosHint
          ? 'تثبيت سبيل: زرار المشاركة ← «إضافة إلى الشاشة الرئيسية».'
          : 'سبيل يشتغل من غير نت لو ثبّتّه على الشاشة.'}
      </span>
      {iosHint ? null : (
        <button
          type="button"
          className="pwa-action"
          onClick={() => {
            void promptInstall().then((accepted) => {
              if (accepted) onInstalled?.()
            })
          }}
        >
          ثبّت
        </button>
      )}
      <button type="button" className="pwa-close" aria-label="إخفاء" onClick={dismiss}>
        ✕
      </button>
    </div>
  )
}
