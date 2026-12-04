/** True when running from the Home Screen, dock, or an app window. */
export const isInstalledApp = () =>
  window.matchMedia?.('(display-mode: standalone)').matches === true ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/**
 * Asks the browser to exempt the studio from storage cleanup. Browsers decide
 * silently, and installed apps are the most likely to be granted it.
 */
export async function keepInstalledAppData() {
  if (!isInstalledApp() || !navigator.storage?.persist) return
  try {
    if (!(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    // Studio data settings still offer a manual request.
  }
}
