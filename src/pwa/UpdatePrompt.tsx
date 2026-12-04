import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** Offers new versions instead of reloading the app mid-entry. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // Home Screen apps can stay open for days, so check when reopened.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(() => undefined)
        }
      })
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    const timer = window.setTimeout(() => setOfflineReady(false), 5000)
    return () => window.clearTimeout(timer)
  }, [offlineReady, setOfflineReady])

  if (needRefresh) {
    return (
      <div className="update-prompt" role="alert">
        <span>
          <strong>A new version of PieceOfMine is ready.</strong>
          <small>Your studio stays on this device.</small>
        </span>
        <div className="update-prompt__actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => void updateServiceWorker(true)}
          >
            Update
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => setNeedRefresh(false)}
          >
            Later
          </button>
        </div>
      </div>
    )
  }

  if (offlineReady) {
    return (
      <div className="update-prompt update-prompt--quiet" role="status">
        PieceOfMine now works offline.
      </div>
    )
  }

  return null
}
