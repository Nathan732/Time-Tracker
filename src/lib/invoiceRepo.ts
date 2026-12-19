import { getDb } from './db'
import { formatInvoiceNumber } from './invoice'
import { DEFAULT_SETTINGS, normalizeSettings } from './settings'
import type { Invoice } from './types'

export async function listInvoices(): Promise<Invoice[]> {
  return (await getDb()).getAll('invoices')
}

export async function putInvoice(invoice: Invoice): Promise<void> {
  await (await getDb()).put('invoices', invoice)
}

export async function deleteInvoiceById(id: string): Promise<void> {
  await (await getDb()).delete('invoices', id)
}

/**
 * Saves a new invoice and advances the invoice counter in ONE transaction.
 * The number comes from the counter in settings and skips any number already
 * used, so an invoice number is never issued twice. Returns the saved invoice
 * (whose number may differ from the one previewed if the counter had moved).
 */
export async function createInvoice(invoice: Invoice): Promise<Invoice> {
  const tx = (await getDb()).transaction(['invoices', 'settings'], 'readwrite')
  const stored = await tx.objectStore('settings').get('main')
  const settings = stored === undefined ? DEFAULT_SETTINGS : normalizeSettings(stored)
  const taken = new Set((await tx.objectStore('invoices').getAll()).map((i) => i.number))

  const { prefix } = settings.invoice
  let sequence = settings.invoice.nextNumber
  while (taken.has(formatInvoiceNumber(prefix, sequence))) sequence++

  const saved: Invoice = { ...invoice, number: formatInvoiceNumber(prefix, sequence) }
  await tx.objectStore('invoices').add(saved)
  await tx.objectStore('settings').put(
    { ...settings, invoice: { ...settings.invoice, nextNumber: sequence + 1 } },
    'main',
  )
  await tx.done
  return saved
}
