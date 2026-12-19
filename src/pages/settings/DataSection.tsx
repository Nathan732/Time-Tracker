import { useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Notice } from '../../components/Notice'
import { SettingsSection } from '../../components/SettingsFields'
import { MAX_BACKUP_BYTES, backupFilename, buildBackup, parseBackup, type BackupData } from '../../lib/backup'
import { clearAllData, replaceAllData } from '../../lib/dataRepo'
import { saveFile } from '../../lib/files'
import { formatDay } from '../../lib/time'
import { useInvoices } from '../../state/InvoicesContext'
import { useSessions } from '../../state/SessionsContext'
import { useSettings } from '../../state/SettingsContext'

type Message = { tone: 'success' | 'danger'; text: string }

interface PendingImport {
  data: BackupData
  fileName: string
  exportedAt: string | null
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Backup export, restore from a backup file, and wipe-everything. */
export function DataSection() {
  const { settings, update, reload: reloadSettings } = useSettings()
  const { sessions, reload: reloadSessions } = useSessions()
  const { invoices, reload: reloadInvoices } = useInvoices()

  const [message, setMessage] = useState<Message | null>(null)
  const [pending, setPending] = useState<PendingImport | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const lastBackup = settings.app.lastBackupAt

  async function onExport() {
    setMessage(null)
    try {
      const now = new Date()
      const backup = buildBackup({ settings, sessions, invoices }, now)
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const outcome = await saveFile(backupFilename(now), blob)
      if (outcome === 'cancelled') return
      update((s) => ({ ...s, app: { ...s.app, lastBackupAt: now.toISOString() } }))
      setMessage({
        tone: 'success',
        text:
          outcome === 'shared'
            ? 'Backup ready. Keep that file somewhere safe, like iCloud Drive.'
            : 'Backup downloaded. Keep that file somewhere safe.',
      })
    } catch {
      setMessage({ tone: 'danger', text: 'We couldn’t create the backup file. Please try again.' })
    }
  }

  async function onFilePicked(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = '' // allow picking the same file again
    if (!file) return
    setMessage(null)
    if (file.size > MAX_BACKUP_BYTES) {
      setMessage({ tone: 'danger', text: 'That file is too large to be a backup from this app.' })
      return
    }
    let text: string
    try {
      text = await file.text()
    } catch {
      setMessage({ tone: 'danger', text: 'We couldn’t read that file. Please try again.' })
      return
    }
    const result = parseBackup(text)
    if (!result.ok) {
      setMessage({ tone: 'danger', text: `${result.message} Nothing was changed.` })
      return
    }
    setPending({ data: result.data, fileName: file.name, exportedAt: result.exportedAt })
  }

  async function onConfirmImport() {
    if (!pending) return
    setBusy(true)
    try {
      // The restored data is itself a backup from `exportedAt`, so count that as the last backup.
      const restoredSettings = {
        ...pending.data.settings,
        app: {
          ...pending.data.settings.app,
          lastBackupAt: pending.exportedAt ?? pending.data.settings.app.lastBackupAt,
        },
      }
      await replaceAllData(restoredSettings, pending.data.sessions, pending.data.invoices)
      await Promise.all([reloadSettings(), reloadSessions(), reloadInvoices()])
      setMessage({
        tone: 'success',
        text: `Restored ${plural(pending.data.sessions.length, 'session', 'sessions')}, ${plural(pending.data.invoices.length, 'invoice', 'invoices')} and your settings.`,
      })
    } catch {
      setMessage({
        tone: 'danger',
        text: 'We couldn’t restore that backup, so nothing was changed. Please try again.',
      })
    }
    setBusy(false)
    setPending(null)
  }

  async function onConfirmClear() {
    setBusy(true)
    try {
      await clearAllData()
      await Promise.all([reloadSettings(), reloadSessions(), reloadInvoices()])
      setMessage({ tone: 'success', text: 'All data on this device has been cleared.' })
    } catch {
      setMessage({ tone: 'danger', text: 'We couldn’t clear your data. Please try again.' })
    }
    setBusy(false)
    setConfirmClear(false)
  }

  const importSummary = pending && describeBackup(pending)

  return (
    <SettingsSection
      title="Your data"
      description="Everything is stored only on this device. If you delete the app or clear Safari’s website data, it is erased, so export a backup regularly."
    >
      <p className="text-sm text-muted">
        {lastBackup
          ? `Last backup: ${formatDay(lastBackup)}`
          : 'You haven’t made a backup yet.'}
      </p>

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <div className="flex flex-col gap-3">
        <Button variant="primary" onClick={() => void onExport()}>
          Export backup
        </Button>
        <Button onClick={() => fileInput.current?.click()}>Import backup</Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => void onFilePicked(e.target.files?.[0])}
        />
      </div>
      <p className="text-xs text-muted">
        Backups never include bank details; the app doesn’t keep them.
      </p>

      <button
        type="button"
        onClick={() => setConfirmClear(true)}
        className="w-full py-2 text-sm font-semibold text-danger"
      >
        Clear application data
      </button>

      {pending && (
        <ConfirmDialog
          title="Replace your data?"
          message={
            <>
              {importSummary} Importing replaces everything currently in the app (
              {plural(sessions.length, 'session', 'sessions')}, {plural(invoices.length, 'invoice', 'invoices')} and
              your settings). If you’re not sure, export a backup first.
            </>
          }
          confirmLabel="Replace data"
          busy={busy}
          onConfirm={() => void onConfirmImport()}
          onCancel={() => setPending(null)}
        />
      )}

      {confirmClear && (
        <ConfirmDialog
          title="Clear all data?"
          message="This permanently deletes every session and all of your settings from this device. It can’t be undone. Export a backup first if you might need anything back."
          confirmLabel="Delete everything"
          requireText="DELETE"
          busy={busy}
          onConfirm={() => void onConfirmClear()}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </SettingsSection>
  )
}

function describeBackup({ data, exportedAt, fileName }: PendingImport): string {
  const count = `${fileName} contains ${plural(data.sessions.length, 'session', 'sessions')} and ${plural(data.invoices.length, 'invoice', 'invoices')}`
  return exportedAt ? `${count}, exported on ${formatDay(exportedAt)}.` : `${count}.`
}
