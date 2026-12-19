import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Field, inputClass } from '../../components/Field'
import { InvoicePreviewPanel } from '../../components/InvoicePreviewPanel'
import { Notice } from '../../components/Notice'
import { PaymentDetailsForm } from '../../components/PaymentDetailsForm'
import { useInvoiceArtifacts } from '../../components/useInvoiceArtifacts'
import {
  MAX_CHARGES,
  addDaysToKey,
  buildInvoice,
  buildLines,
  computeTotals,
  defaultPreset,
  formatInvoiceNumber,
  formatPeriod,
  invoicedSessionMap,
  periodForPreset,
  sessionsInPeriod,
  twoWeekPeriod,
  type Period,
  type PeriodPreset,
  type Totals,
} from '../../lib/invoice'
import { exportInvoicePdf } from '../../lib/invoiceExport'
import { parseMoney } from '../../lib/money'
import { hasPaymentDetails } from '../../lib/paymentDetails'
import { formatDuration, formatUsd, toLocalDateKey } from '../../lib/time'
import type { Invoice, InvoiceCharge } from '../../lib/types'
import { useInvoices } from '../../state/InvoicesContext'
import { usePaymentDetails } from '../../state/PaymentDetailsContext'
import { useSessions } from '../../state/SessionsContext'
import { useSettings } from '../../state/SettingsContext'

const PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: 'this-week', label: 'This week' },
  { value: 'last-week', label: 'Last week' },
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'custom', label: 'Custom' },
]

interface ChargeRow {
  key: string
  label: string
  amount: string
}

type Blocker = { text: string; to?: string; linkLabel?: string }

/** The next free invoice number, matching what saving will assign. */
function nextFreeNumber(prefix: string, start: number, taken: Set<string>): string {
  let n = start
  while (taken.has(formatInvoiceNumber(prefix, n))) n++
  return formatInvoiceNumber(prefix, n)
}

export function NewInvoice() {
  const { status: settingsStatus } = useSettings()
  const { status: sessionsStatus } = useSessions()
  const { status: invoicesStatus } = useInvoices()

  if ([settingsStatus, sessionsStatus, invoicesStatus].includes('error')) {
    return (
      <Notice tone="danger">
        We couldn’t open your saved data. Nothing has been deleted. Go back and try again.
      </Notice>
    )
  }
  if ([settingsStatus, sessionsStatus, invoicesStatus].includes('loading')) {
    return <p className="text-muted">Loading…</p>
  }
  // Mounted only once data is ready, so the form starts from the real settings.
  return <Builder />
}

function Builder() {
  const navigate = useNavigate()
  const { settings } = useSettings()
  const { sessions, active } = useSessions()
  const { invoices } = useInvoices()
  const { details } = usePaymentDetails()

  const now = useMemo(() => new Date(), [])
  const todayKey = toLocalDateKey(now)
  const weekStartsOn = settings.app.weekStartsOn
  const terms = settings.payment.termsDays

  const initialPreset = defaultPreset(settings.invoice.billingPeriod)

  // "Create a revised invoice" links here with the original period filled in.
  const [params] = useSearchParams()
  const isKey = (v: string | null): v is string => v !== null && /^\d{4}-\d{2}-\d{2}$/.test(v)
  const startParam = params.get('start')
  const endParam = params.get('end')
  const revised = isKey(startParam) && isKey(endParam) && startParam <= endParam
  const revises = revised ? params.get('revises') : null

  const [preset, setPreset] = useState<PeriodPreset>(revised ? 'custom' : initialPreset)
  const [period, setPeriod] = useState<Period>(() =>
    revised
      ? { start: startParam, end: endParam }
      : settings.invoice.billingPeriod === 'two-weeks'
        ? twoWeekPeriod(now, weekStartsOn)
        : periodForPreset(initialPreset, now, weekStartsOn),
  )
  const [invoiceDate, setInvoiceDate] = useState(todayKey)
  const [dueDate, setDueDate] = useState(() => addDaysToKey(todayKey, terms))
  const [dueEdited, setDueEdited] = useState(false)
  const [charges, setCharges] = useState<ChargeRow[]>([])
  const [includeInvoiced, setIncludeInvoiced] = useState(revises !== null)
  const [step, setStep] = useState<'edit' | 'preview'>('edit')

  // ---------- what will be billed ----------
  const inPeriod = useMemo(() => sessionsInPeriod(sessions, period), [sessions, period])
  const invoicedMap = useMemo(() => invoicedSessionMap(invoices), [invoices])
  const alreadyInvoiced = inPeriod.filter((s) => invoicedMap.has(s.id))
  const billable = includeInvoiced ? inPeriod : inPeriod.filter((s) => !invoicedMap.has(s.id))
  const missingDescriptions = billable.filter((s) => !s.description.trim()).length
  const runningInPeriod = active !== null && active.date >= period.start && active.date <= period.end

  // ---------- additional charges ----------
  const parsedCharges = charges.map((c) => {
    const label = c.label.trim()
    const empty = label === '' && c.amount.trim() === ''
    const money = parseMoney(c.amount)
    const cents = money.ok ? money.cents : null
    const charge: InvoiceCharge | null =
      !empty && label !== '' && cents !== null ? { label, amountCents: cents } : null
    return { empty, charge }
  })
  const incompleteCharge = parsedCharges.some((c) => !c.empty && c.charge === null)
  const validCharges = parsedCharges.flatMap((c) => (c.charge ? [c.charge] : []))

  // ---------- can we continue? ----------
  const rate = settings.payment.hourlyRateCents
  const blockers: Blocker[] = []
  if (rate === null) blockers.push({ text: 'Set your hourly rate.', to: '/settings', linkLabel: 'Open Settings' })
  if (!settings.personal.name.trim()) blockers.push({ text: 'Add your name.', to: '/settings', linkLabel: 'Open Settings' })
  if (!settings.client.name.trim()) blockers.push({ text: 'Add your client’s name.', to: '/settings', linkLabel: 'Open Settings' })
  if (period.start > period.end) blockers.push({ text: 'The start date must be on or before the end date.' })
  else if (billable.length === 0) {
    blockers.push({
      text:
        inPeriod.length > 0
          ? 'Every session in this period is already on an invoice. Turn on “Include already-invoiced sessions” to bill them again.'
          : 'There are no completed sessions in this period.',
    })
  }
  if (dueDate < invoiceDate) blockers.push({ text: 'The due date can’t be before the invoice date.' })
  if (incompleteCharge) blockers.push({ text: 'Finish or remove the additional charge (it needs a name and an amount).' })

  const number = nextFreeNumber(settings.invoice.prefix, settings.invoice.nextNumber, new Set(invoices.map((i) => i.number)))

  const preview: Totals | null =
    rate === null || billable.length === 0 ? null : computeTotals(buildLines(billable, rate), validCharges)

  // Captured at the moment she taps Preview, so the preview and the saved
  // invoice are exactly what she reviewed.
  const invoice: Invoice | null = useMemo(() => {
    if (step !== 'preview' || rate === null || blockers.length > 0) return null
    return buildInvoice({
      settings, sessions: billable, hourlyRateCents: rate, number, invoiceDate, dueDate,
      periodStart: period.start, periodEnd: period.end, charges: validCharges, now: new Date(),
    })
  }, [step])

  function pickPreset(p: PeriodPreset) {
    setPreset(p)
    if (p !== 'custom') setPeriod(periodForPreset(p, now, weekStartsOn))
  }

  function changeInvoiceDate(value: string) {
    setInvoiceDate(value)
    if (value && !dueEdited) setDueDate(addDaysToKey(value, terms))
  }

  if (step === 'preview' && invoice) {
    return <PreviewStep invoice={invoice} onBack={() => setStep('edit')} />
  }

  return (
    <div className="space-y-4">
      <div className="px-1 pb-2 pt-2">
        <Link to="/invoices" className="text-sm font-semibold text-accent">‹ Invoices</Link>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">New invoice</h1>
        <p className="mt-1 text-muted">Will be numbered {number}</p>
      </div>

      {revises && (
        <Notice>
          This creates a <span className="font-semibold">new invoice with a new number</span> for the
          same period as {revises}. {revises} stays exactly as it was. Let your client know which one
          to use.
        </Notice>
      )}

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Billing period</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Billing period">
          {PRESETS.map((p) => (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={preset === p.value}
              onClick={() => pickPreset(p.value)}
              className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition active:scale-95 ${
                preset === p.value ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {preset === 'custom' ? (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label="From" htmlFor="period-start">
              <input id="period-start" type="date" className={inputClass} value={period.start}
                onChange={(e) => e.target.value && setPeriod({ ...period, start: e.target.value })} />
            </Field>
            <Field label="To" htmlFor="period-end">
              <input id="period-end" type="date" className={inputClass} value={period.end}
                onChange={(e) => e.target.value && setPeriod({ ...period, end: e.target.value })} />
            </Field>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">{formatPeriod(period.start, period.end)}</p>
        )}

        <div className="mt-4 border-t border-line pt-4">
          {preview ? (
            <p className="text-sm">
              <span className="font-semibold">{billable.length} {billable.length === 1 ? 'session' : 'sessions'}</span>
              {' · '}{formatDuration(preview.totalMinutes)}{' · '}
              <span className="font-semibold">{formatUsd(preview.totalCents)}</span>
            </p>
          ) : (
            <p className="text-sm text-muted">Nothing to bill in this period yet.</p>
          )}
        </div>
      </Card>

      {runningInPeriod && (
        <Notice>You’re still clocked in. The running session isn’t included until you clock out.</Notice>
      )}

      {alreadyInvoiced.length > 0 && (
        <Card>
          <p className="text-sm">
            <span className="font-semibold">
              {alreadyInvoiced.length} {alreadyInvoiced.length === 1 ? 'session' : 'sessions'}
            </span>{' '}
            in this period {alreadyInvoiced.length === 1 ? 'is' : 'are'} already on{' '}
            {[...new Set(alreadyInvoiced.map((s) => invoicedMap.get(s.id)))].join(', ')}.
            {includeInvoiced ? ' They will be billed again.' : ' They’ve been left out so you don’t bill twice.'}
          </p>
          <label className="mt-3 flex min-h-10 items-center gap-3 text-sm font-medium">
            <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={includeInvoiced}
              onChange={(e) => setIncludeInvoiced(e.target.checked)} />
            Include already-invoiced sessions
          </label>
        </Card>
      )}

      {missingDescriptions > 0 && (
        <Notice action={{ label: 'Open timesheet', onClick: () => navigate('/timesheet') }}>
          {missingDescriptions} {missingDescriptions === 1 ? 'session has' : 'sessions have'} no
          description and will appear as “Work session”.
        </Notice>
      )}

      <Card>
        <h2 className="mb-4 text-lg font-semibold">Dates</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Invoice date" htmlFor="inv-date">
            <input id="inv-date" type="date" className={inputClass} value={invoiceDate}
              onChange={(e) => changeInvoiceDate(e.target.value)} />
          </Field>
          <Field label="Due date" htmlFor="due-date">
            <input id="due-date" type="date" className={inputClass} value={dueDate}
              onChange={(e) => { if (e.target.value) { setDueDate(e.target.value); setDueEdited(true) } }} />
          </Field>
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">Additional charges</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Optional. For example, parking or supplies.</p>
        <div className="space-y-3">
          {charges.map((c) => (
            <div key={c.key} className="flex items-end gap-2">
              <div className="flex-1">
                <Field label="Description" htmlFor={`charge-label-${c.key}`}>
                  <input id={`charge-label-${c.key}`} className={inputClass} value={c.label} maxLength={60}
                    onChange={(e) => setCharges(charges.map((x) => (x.key === c.key ? { ...x, label: e.target.value } : x)))} />
                </Field>
              </div>
              <div className="w-28">
                <Field label="Amount" htmlFor={`charge-amount-${c.key}`}>
                  <input id={`charge-amount-${c.key}`} className={inputClass} value={c.amount} inputMode="decimal" placeholder="0.00"
                    onChange={(e) => setCharges(charges.map((x) => (x.key === c.key ? { ...x, amount: e.target.value } : x)))} />
                </Field>
              </div>
              <button type="button" aria-label="Remove charge"
                onClick={() => setCharges(charges.filter((x) => x.key !== c.key))}
                className="mb-1 flex h-10 w-10 items-center justify-center rounded-full text-xl text-muted active:scale-95">
                ×
              </button>
            </div>
          ))}
        </div>
        {charges.length < MAX_CHARGES && (
          <button type="button" className="mt-3 text-sm font-semibold text-accent"
            onClick={() => setCharges([...charges, { key: crypto.randomUUID(), label: '', amount: '' }])}>
            + Add a charge
          </button>
        )}
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-semibold">Payment details</h2>
        <PaymentDetailsForm />
      </Card>

      {blockers.length > 0 && (
        <Notice>
          <span className="block">Before you continue:</span>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {blockers.map((b) => (
              <li key={b.text}>
                {b.text}{' '}
                {b.to && <Link to={b.to} className="font-semibold underline">{b.linkLabel}</Link>}
              </li>
            ))}
          </ul>
        </Notice>
      )}

      <Button variant="primary" className="w-full" disabled={blockers.length > 0} onClick={() => setStep('preview')}>
        Preview invoice
      </Button>
      {!hasPaymentDetails(details) && blockers.length === 0 && (
        <p className="text-center text-xs text-muted">No payment details entered yet. They’ll be left off the invoice.</p>
      )}
    </div>
  )
}

/** Review the finished invoice, then save it and hand over the PDF. */
function PreviewStep({ invoice, onBack }: { invoice: Invoice; onBack: () => void }) {
  const navigate = useNavigate()
  const { create } = useInvoices()
  const { details } = usePaymentDetails()
  const artifacts = useInvoiceArtifacts(invoice, details)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setSaving(true)
    setError(null)
    const result = await create(invoice)
    if (!result.ok) {
      setError(result.message)
      setSaving(false)
      return
    }
    const saved = result.value
    let pdfFailed = false
    try {
      // Reuse the already-built PDF when the number didn't change, so the share sheet opens instantly.
      await exportInvoicePdf(saved, details, saved.number === invoice.number ? artifacts.blob : null)
    } catch {
      pdfFailed = true
    }
    navigate(`/invoices/${saved.id}`, { replace: true, state: { pdfFailed } })
  }

  return (
    <div className="space-y-4">
      <div className="px-1 pb-2 pt-2">
        <h1 className="text-3xl font-semibold tracking-tight">Preview</h1>
        <p className="mt-1 text-muted">Check everything looks right before you save.</p>
      </div>

      {!hasPaymentDetails(details) && (
        <Notice action={{ label: 'Add payment details', onClick: onBack }}>
          No payment details are on this invoice, so your client won’t see how to pay you.
        </Notice>
      )}

      <InvoicePreviewPanel artifacts={artifacts} />

      {error && <Notice tone="danger">{error}</Notice>}

      <div className="flex gap-3">
        <Button className="flex-1" onClick={onBack} disabled={saving}>Edit</Button>
        <Button variant="primary" className="flex-[2]" onClick={() => void save()} disabled={saving || artifacts.failed || !artifacts.laid}>
          {saving ? 'Saving…' : 'Save & get PDF'}
        </Button>
      </div>
    </div>
  )
}
