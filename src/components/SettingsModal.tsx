import { format, formatDistanceToNow, parseISO } from 'date-fns'
import {
  Archive,
  HardDrive,
  LifeBuoy,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { BackupError, saveFile, type BackupContents } from '../backup/backup'
import { isInstalledApp } from '../pwa/installedApp'
import {
  SETTING_LAST_BACKUP,
  useStudioActions,
  useStudioPersistence,
  useStudioSetting,
  type StudioActions,
} from '../store/hooks'
import { Modal } from './Modal'

const FEEDBACK_URL = 'https://github.com/ember1050/PieceOfMine/issues/new'

type PreparedBackup = Awaited<ReturnType<StudioActions['createBackup']>>

const countOf = (count: number, noun: string) =>
  `${count} ${count === 1 ? noun : `${noun}s`}`

const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`

export function SettingsModal({
  hasSampleData,
  onClose,
  onToast,
}: {
  hasSampleData: boolean
  onClose: () => void
  onToast: (message: string) => void
}) {
  const actions = useStudioActions()
  const persistence = useStudioPersistence()
  const lastBackup = useStudioSetting(SETTING_LAST_BACKUP)
  const [storage, setStorage] = useState<{
    persisted?: boolean
    usage?: number
  }>({})
  const [prepared, setPrepared] = useState<PreparedBackup>()
  const [pendingRestore, setPendingRestore] = useState<BackupContents>()
  const [confirmErase, setConfirmErase] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    let active = true
    const load = async () => {
      const persisted = await navigator.storage
        ?.persisted?.()
        .catch(() => undefined)
      const estimate = await navigator.storage
        ?.estimate?.()
        .catch(() => undefined)
      if (active) setStorage({ persisted, usage: estimate?.usage })
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    setError(undefined)
    try {
      await task()
    } finally {
      setBusy(false)
    }
  }

  const requestPersistence = () =>
    run(async () => {
      const granted = (await navigator.storage?.persist?.()) ?? false
      setStorage((current) => ({ ...current, persisted: granted }))
      onToast(
        granted
          ? 'Your studio is protected from automatic cleanup'
          : 'Not allowed yet. Add PieceOfMine to your Home Screen, then try again.',
      )
    })

  const prepareBackup = () =>
    run(async () => {
      try {
        setPrepared(await actions.createBackup())
      } catch {
        setError('The backup couldn’t be created. Please try again.')
      }
    })

  // Called directly from the tap so the share sheet is allowed to open.
  const saveBackup = async () => {
    if (!prepared) return
    const result = await saveFile(prepared.blob, prepared.filename)
    if (result !== 'saved') return
    await actions.setSetting(SETTING_LAST_BACKUP, new Date().toISOString())
    setPrepared(undefined)
    onToast('Backup saved')
  }

  const pickRestore = (file: File | undefined) =>
    run(async () => {
      if (!file) return
      try {
        setPendingRestore(await actions.readBackup(file))
      } catch (reason) {
        setError(
          reason instanceof BackupError
            ? reason.message
            : 'That backup couldn’t be read.',
        )
      }
    })

  const confirmRestore = () =>
    run(async () => {
      if (!pendingRestore) return
      await actions.restoreBackup(pendingRestore)
      setPendingRestore(undefined)
      onToast('Backup restored')
      onClose()
    })

  const toggleSamples = () =>
    run(async () => {
      if (hasSampleData) {
        await actions.removeSampleData()
        onToast('Sample pieces removed')
      } else {
        await actions.loadSampleData()
        onToast('Sample pieces added')
      }
    })

  const eraseEverything = () =>
    run(async () => {
      await actions.eraseAllData()
      setConfirmErase(false)
      onToast('Everything on this device was erased')
      onClose()
    })

  return (
    <Modal title="Studio data" eyebrow="Settings" onClose={onClose}>
      <div className="settings">
        {persistence === 'memory' && (
          <p className="settings-warning" role="alert">
            Demo mode: nothing you do here is saved.
          </p>
        )}

        <section className="settings-section">
          <h3>
            <HardDrive size={18} /> On this device
          </h3>
          <p>
            {persistence === 'device'
              ? `Your studio is saved in this browser${
                  storage.usage !== undefined
                    ? ` · ${formatBytes(storage.usage)}`
                    : ''
                }.`
              : 'This session isn’t saved.'}
          </p>
          {persistence === 'device' &&
            (storage.persisted ? (
              <p className="settings-ok">
                <ShieldCheck size={16} /> Protected from automatic cleanup.
              </p>
            ) : (
              <>
                <p className="settings-note">
                  The browser may clear saved data when the device runs low on
                  space. Back up regularly.
                </p>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={requestPersistence}
                  disabled={busy}
                >
                  Ask to keep my data
                </button>
              </>
            ))}
          {persistence === 'device' && !isInstalledApp() && (
            <p className="settings-note">
              <strong>Install the app:</strong> on iPhone, tap Share, then Add
              to Home Screen. Its storage is separate from Safari’s, so pieces
              added here won’t appear there. Move them with a backup.
            </p>
          )}
        </section>

        <section className="settings-section">
          <h3>
            <Archive size={18} /> Backup
          </h3>
          <p>
            {lastBackup
              ? `Last backup ${formatDistanceToNow(parseISO(lastBackup), { addSuffix: true })}.`
              : 'You haven’t made a backup yet.'}
          </p>
          <p className="settings-note">
            A backup is one file with every piece, studio day, and photo. Keep
            it in Files or iCloud Drive, or email it to yourself.
          </p>
          <div className="settings-actions">
            {prepared ? (
              <button
                type="button"
                className="primary-button"
                onClick={saveBackup}
              >
                Save backup file · {formatBytes(prepared.blob.size)}
              </button>
            ) : (
              <button
                type="button"
                className="primary-button"
                onClick={prepareBackup}
                disabled={busy}
              >
                Back up now
              </button>
            )}
            <label className="secondary-button settings-file">
              Restore from backup
              <input
                type="file"
                accept=".zip,application/zip"
                onChange={(event) => {
                  void pickRestore(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
            </label>
          </div>
          {pendingRestore && (
            <div className="settings-confirm" role="alertdialog">
              <p>
                Replace everything on this device with the backup from{' '}
                <strong>
                  {format(parseISO(pendingRestore.exportedAt), 'MMMM d, yyyy')}
                </strong>
                ? It has {countOf(pendingRestore.tables.pieces.length, 'piece')}{' '}
                and {countOf(pendingRestore.photos.size, 'photo')}. This can’t be
                undone.
              </p>
              <div className="settings-actions">
                <button
                  type="button"
                  className="danger-button"
                  onClick={confirmRestore}
                  disabled={busy}
                >
                  Replace my data
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setPendingRestore(undefined)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="settings-section">
          <h3>
            <Sparkles size={18} /> Sample pieces
          </h3>
          <p className="settings-note">
            {hasSampleData
              ? 'Sample pieces are on your shelves. Removing them keeps everything you added.'
              : 'Add a few sample pieces and studio days to explore the app.'}
          </p>
          <button
            type="button"
            className="secondary-button"
            onClick={toggleSamples}
            disabled={busy}
          >
            {hasSampleData ? 'Remove sample pieces' : 'Add sample pieces'}
          </button>
        </section>

        <section className="settings-section">
          <h3>
            <Trash2 size={18} /> Erase everything
          </h3>
          {confirmErase ? (
            <div className="settings-confirm" role="alertdialog">
              <p>
                This deletes every piece, studio day, and photo on this device.
                Make a backup first if you might want them back.
              </p>
              <div className="settings-actions">
                <button
                  type="button"
                  className="danger-button"
                  onClick={eraseEverything}
                  disabled={busy}
                >
                  Erase everything
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setConfirmErase(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="text-button settings-danger-link"
              onClick={() => setConfirmErase(true)}
            >
              Erase all data on this device…
            </button>
          )}
        </section>

        <section className="settings-section">
          <h3>
            <LifeBuoy size={18} /> Help
          </h3>
          <a
            className="secondary-button"
            href={FEEDBACK_URL}
            target="_blank"
            rel="noreferrer"
          >
            Send feedback or report a problem
          </a>
          <p className="settings-version">Version {__APP_VERSION__}</p>
        </section>

        {error && (
          <p className="settings-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
