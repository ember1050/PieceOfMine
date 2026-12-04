import { useEffect, useState } from 'react'
import App from './App'
import { Brand } from './components/Brand'
import { keepInstalledAppData } from './pwa/installedApp'
import { UpdatePrompt } from './pwa/UpdatePrompt'
import {
  createIdbPhotoStore,
  createMemoryPhotoStore,
  type PhotoStore,
} from './photos/photoStore'
import { initialSeed, SETTING_INITIALIZED } from './store/seed'
import { createMemoryStore, type StudioStore } from './store/store'
import { StudioProvider } from './store/StudioProvider'
import { applyChanges, emptyTables, getSetting } from './store/tables'

interface OpenedStudio {
  store: StudioStore
  photos: PhotoStore
}

type OpenState =
  | { status: 'opening' }
  | ({ status: 'ready' } & OpenedStudio)
  | { status: 'error'; message: string }
  | { status: 'insecure' }

let saveErrorListener: ((message: string) => void) | undefined
let opening: Promise<OpenedStudio> | undefined

const describe = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

async function openDeviceStudio(): Promise<OpenedStudio> {
  const { openPowerSyncStore } = await import('./store/powersyncStore')
  const store = await openPowerSyncStore({
    onError: (error) => saveErrorListener?.(describe(error)),
  })
  if (!getSetting(store.getSnapshot().tables, SETTING_INITIALIZED)) {
    await store.apply(initialSeed(new Date(), true))
  }
  void keepInstalledAppData()
  return { store, photos: createIdbPhotoStore() }
}

function openDemoStudio(): OpenedStudio {
  return {
    store: createMemoryStore(
      applyChanges(emptyTables(), initialSeed(new Date(), true)),
    ),
    photos: createMemoryPhotoStore(),
  }
}

export function StudioRoot() {
  return (
    <>
      <StudioGate />
      <UpdatePrompt />
    </>
  )
}

/** Opens the on-device studio database before showing the app. */
function StudioGate() {
  const [state, setState] = useState<OpenState>(() =>
    window.isSecureContext ? { status: 'opening' } : { status: 'insecure' },
  )
  const [attempt, setAttempt] = useState(0)
  const [saveError, setSaveError] = useState<string>()

  useEffect(() => {
    saveErrorListener = setSaveError
    return () => {
      saveErrorListener = undefined
    }
  }, [])

  useEffect(() => {
    if (!window.isSecureContext) return
    let active = true
    opening ??= openDeviceStudio()
    opening
      .then((opened) => {
        if (active) setState({ status: 'ready', ...opened })
      })
      .catch((error: unknown) => {
        opening = undefined
        if (active) setState({ status: 'error', message: describe(error) })
      })
    return () => {
      active = false
    }
  }, [attempt])

  if (state.status === 'ready') {
    return (
      <StudioProvider store={state.store} photos={state.photos}>
        {saveError && (
          <div className="save-error" role="alert">
            <span>
              <strong>Your last change wasn’t saved.</strong> {saveError}
            </span>
            <button type="button" onClick={() => setSaveError(undefined)}>
              Dismiss
            </button>
          </div>
        )}
        <App />
      </StudioProvider>
    )
  }

  return (
    <div className="studio-gate">
      <div className="studio-gate__card">
        <Brand />
        {state.status === 'opening' ? (
          <p className="studio-gate__status" role="status">
            Opening your studio…
          </p>
        ) : state.status === 'insecure' ? (
          <>
            <h1>Saving needs a secure address</h1>
            <p>
              This address doesn’t start with https, so the browser blocks the
              storage PieceOfMine uses. You can look around, but changes won’t
              be saved here.
            </p>
            <div className="studio-gate__actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => setState({ status: 'ready', ...openDemoStudio() })}
              >
                Continue without saving
              </button>
            </div>
          </>
        ) : (
          <>
            <h1>We couldn’t open your saved studio</h1>
            <p>
              Your pieces are still stored on this device. Close PieceOfMine
              completely, then open it again. On iPhone, swipe it away in the
              app switcher.
            </p>
            <p className="studio-gate__detail">{state.message}</p>
            <div className="studio-gate__actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setState({ status: 'opening' })
                  setAttempt((value) => value + 1)
                }}
              >
                Try again
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => setState({ status: 'ready', ...openDemoStudio() })}
              >
                Continue without saving
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
