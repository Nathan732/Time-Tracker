import { usePaymentDetails } from '../state/PaymentDetailsContext'
import type { PaymentDetails } from '../lib/paymentDetails'
import { hasPaymentDetails } from '../lib/paymentDetails'
import { Field, inputClass } from './Field'

const FIELDS: { key: keyof PaymentDetails; label: string; placeholder?: string; numeric?: boolean }[] = [
  { key: 'bankName', label: 'Bank name' },
  { key: 'accountHolder', label: 'Account holder' },
  { key: 'routingNumber', label: 'Routing number', numeric: true },
  { key: 'accountNumber', label: 'Account number', numeric: true },
]

/**
 * Where bank details are typed for an invoice. They live in memory only: not
 * saved to the device, not in backups, and forgotten when the app is closed.
 */
export function PaymentDetailsForm() {
  const { details, setDetails, clear } = usePaymentDetails()
  const set = (key: keyof PaymentDetails, value: string) => setDetails({ ...details, [key]: value })

  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent">
        These details go on the PDF only. They are never saved, included in backups, or sent
        anywhere, and they’re forgotten when you close the app.
      </p>
      {FIELDS.map(({ key, label, numeric }) => (
        <Field key={key} label={label} htmlFor={`pay-${key}`}>
          <input
            id={`pay-${key}`}
            className={inputClass}
            value={details[key]}
            onChange={(e) => set(key, e.target.value)}
            inputMode={numeric ? 'numeric' : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={60}
          />
        </Field>
      ))}
      <Field label="Other payment instructions" htmlFor="pay-other" hint="For example: Zelle: name@example.com">
        <textarea
          id="pay-other"
          className={`${inputClass} min-h-20 resize-none`}
          value={details.other}
          onChange={(e) => set('other', e.target.value)}
          autoComplete="off"
          spellCheck={false}
          maxLength={300}
        />
      </Field>
      {hasPaymentDetails(details) && (
        <button type="button" onClick={clear} className="text-sm font-semibold text-muted underline underline-offset-2">
          Forget these details now
        </button>
      )}
    </div>
  )
}
