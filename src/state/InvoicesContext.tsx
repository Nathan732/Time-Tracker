import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { isFrozen, sameContents } from '../lib/invoice'
import { createInvoice, deleteInvoiceById, listInvoices, putInvoice } from '../lib/invoiceRepo'
import type { Invoice } from '../lib/types'
import type { Result } from './SessionsContext'
import { useSettings } from './SettingsContext'

type Status = 'loading' | 'ready' | 'error'

const SAVE_ERROR =
  'We couldn’t save the invoice to this device’s storage. Nothing was lost. Please try again.'

interface InvoicesApi {
  invoices: Invoice[]
  status: Status
  reload: () => Promise<void>
  /** Saves a new invoice. Its final number may differ from the previewed one. */
  create: (invoice: Invoice) => Promise<Result<Invoice>>
  /** Saves a changed invoice (a new status, or a regenerated draft). */
  update: (invoice: Invoice) => Promise<Result<Invoice>>
  remove: (id: string) => Promise<Result>
}

const InvoicesContext = createContext<InvoicesApi | null>(null)

export function InvoicesProvider({ children }: { children: ReactNode }) {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [status, setStatus] = useState<Status>('loading')
  const { reload: reloadSettings } = useSettings()

  const reload = useCallback(async () => {
    try {
      setInvoices(await listInvoices())
      setStatus('ready')
    } catch {
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'))
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const create = useCallback(
    async (invoice: Invoice): Promise<Result<Invoice>> => {
      try {
        const saved = await createInvoice(invoice)
        setInvoices((prev) => [...prev, saved])
        // The invoice counter in settings moved forward; pick up the new value.
        await reloadSettings()
        return { ok: true, value: saved }
      } catch {
        return { ok: false, message: SAVE_ERROR }
      }
    },
    [reloadSettings],
  )

  const update = useCallback(
    async (invoice: Invoice): Promise<Result<Invoice>> => {
      const existing = invoices.find((i) => i.id === invoice.id)
      // Sent and paid invoices are frozen: only their status may change.
      if (existing && isFrozen(existing) && !sameContents(existing, invoice)) {
        return {
          ok: false,
          message: 'Sent and paid invoices can’t be changed. Create a revised invoice instead.',
        }
      }
      try {
        await putInvoice(invoice)
      } catch {
        return { ok: false, message: SAVE_ERROR }
      }
      setInvoices((prev) => prev.map((i) => (i.id === invoice.id ? invoice : i)))
      return { ok: true, value: invoice }
    },
    [invoices],
  )

  const remove = useCallback(
    async (id: string): Promise<Result> => {
      const existing = invoices.find((i) => i.id === id)
      if (existing && isFrozen(existing)) {
        return { ok: false, message: 'Sent and paid invoices can’t be deleted.' }
      }
      try {
        await deleteInvoiceById(id)
      } catch {
        return { ok: false, message: 'We couldn’t delete the invoice. Please try again.' }
      }
      setInvoices((prev) => prev.filter((i) => i.id !== id))
      return { ok: true, value: undefined }
    },
    [invoices],
  )

  const value = useMemo(
    () => ({ invoices, status, reload, create, update, remove }),
    [invoices, status, reload, create, update, remove],
  )
  return <InvoicesContext.Provider value={value}>{children}</InvoicesContext.Provider>
}

export function useInvoices(): InvoicesApi {
  const ctx = useContext(InvoicesContext)
  if (!ctx) throw new Error('useInvoices must be used inside InvoicesProvider')
  return ctx
}
