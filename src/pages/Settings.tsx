import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import {
  CommittedSetting,
  SegmentedSetting,
  SelectSetting,
  SettingsSection,
  TextSetting,
} from '../components/SettingsFields'
import { centsToInput, parseMoney } from '../lib/money'
import {
  BILLING_PERIODS,
  PAYMENT_TERMS_DAYS,
  paymentTermsLabel,
  type BillingPeriod,
  type Settings,
} from '../lib/settings'
import { useSettings } from '../state/SettingsContext'
import { useInstallState } from '../lib/useInstall'
import { DataSection } from './settings/DataSection'
import { InstallSection } from './settings/InstallSection'
import { RemindersSection } from './settings/RemindersSection'

const PERIOD_LABELS: Record<BillingPeriod, string> = {
  week: 'Weekly',
  'two-weeks': 'Every two weeks',
  month: 'Monthly',
}

export function Settings() {
  const { settings: s, status, saveError, update, reload } = useSettings()
  const install = useInstallState()

  /** Shorthand: change one field inside one settings group. */
  function set<G extends keyof Settings>(group: G, patch: Partial<Settings[G]>) {
    update((cur) => ({ ...cur, [group]: { ...cur[group], ...patch } }))
  }

  if (status === 'loading') {
    return <PageHeader title="Settings" subtitle="Loading…" />
  }
  if (status === 'error') {
    return (
      <>
        <PageHeader title="Settings" />
        <Notice tone="danger" action={{ label: 'Try again', onClick: () => void reload() }}>
          We couldn’t open your saved settings. Nothing has been deleted.
        </Notice>
      </>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" subtitle="Changes save automatically" />

      {saveError && <Notice tone="danger">{saveError}</Notice>}

      {/* Not installed yet: put the install steps first, where they can't be missed. */}
      {!install.standalone && <InstallSection />}

      <SettingsSection title="Your details" description="Shown at the top of your invoices.">
        <TextSetting id="p-name" label="Full name" value={s.personal.name} autoComplete="name"
          onChange={(v) => set('personal', { name: v })} />
        <TextSetting id="p-business" label="Business name (optional)" value={s.personal.businessName}
          onChange={(v) => set('personal', { businessName: v })} />
        <TextSetting id="p-email" label="Email" type="email" value={s.personal.email} autoComplete="email"
          onChange={(v) => set('personal', { email: v })} />
        <TextSetting id="p-phone" label="Phone" type="tel" value={s.personal.phone} autoComplete="tel"
          onChange={(v) => set('personal', { phone: v })} />
        <TextSetting id="p-address" label="Address" multiline value={s.personal.address}
          onChange={(v) => set('personal', { address: v })} />
      </SettingsSection>

      <SettingsSection title="Client" description="Who your invoices are for.">
        <TextSetting id="c-name" label="Client name" value={s.client.name}
          onChange={(v) => set('client', { name: v })} />
        <TextSetting id="c-company" label="Company (optional)" value={s.client.company}
          onChange={(v) => set('client', { company: v })} />
        <TextSetting id="c-email" label="Email" type="email" value={s.client.email}
          hint="Used to pre-fill the recipient when you share an invoice."
          onChange={(v) => set('client', { email: v })} />
        <TextSetting id="c-address" label="Billing address" multiline value={s.client.address}
          onChange={(v) => set('client', { address: v })} />
      </SettingsSection>

      <SettingsSection title="Payment">
        <CommittedSetting
          id="rate"
          label="Hourly rate (USD)"
          prefix="$"
          inputMode="decimal"
          placeholder="0.00"
          value={s.payment.hourlyRateCents}
          format={centsToInput}
          parse={(text) => {
            const r = parseMoney(text)
            return r.ok ? { ok: true, value: r.cents } : { ok: false }
          }}
          errorText="Enter an amount like 25 or 25.50."
          onCommit={(cents) => set('payment', { hourlyRateCents: cents })}
        />
        <SelectSetting
          id="terms"
          label="Payment terms"
          value={s.payment.termsDays}
          options={PAYMENT_TERMS_DAYS.map((d) => ({ value: d, label: paymentTermsLabel(d) }))}
          hint="Sets the due date on each invoice."
          onChange={(v) => set('payment', { termsDays: v })}
        />
        <p className="rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent">
          For your security, bank and account details are never saved in this app. You’ll
          type them in when you create each invoice.
        </p>
      </SettingsSection>

      <SettingsSection title="Invoices">
        <TextSetting id="prefix" label="Invoice prefix" value={s.invoice.prefix} maxLength={20}
          onChange={(v) => set('invoice', { prefix: v })} />
        <CommittedSetting
          id="next-number"
          label="Next invoice number"
          inputMode="numeric"
          value={s.invoice.nextNumber}
          format={String}
          parse={(text) => {
            const n = Number(text.trim())
            return /^\d{1,6}$/.test(text.trim()) && n >= 1 ? { ok: true, value: n } : { ok: false }
          }}
          errorText="Enter a whole number, 1 or higher."
          hint="Each new invoice uses this number, then it counts up."
          onCommit={(n) => set('invoice', { nextNumber: n })}
        />
        <SelectSetting
          id="period"
          label="Default billing period"
          value={s.invoice.billingPeriod}
          options={BILLING_PERIODS.map((p) => ({ value: p, label: PERIOD_LABELS[p] }))}
          onChange={(v) => set('invoice', { billingPeriod: v })}
        />
      </SettingsSection>

      <SettingsSection title="App">
        <SegmentedSetting
          label="Theme"
          value={s.app.theme}
          options={[
            { value: 'system', label: 'Auto' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          onChange={(v) => set('app', { theme: v })}
        />
        <SegmentedSetting
          label="Week starts on"
          value={s.app.weekStartsOn}
          options={[
            { value: 1, label: 'Monday' },
            { value: 0, label: 'Sunday' },
          ]}
          onChange={(v) => set('app', { weekStartsOn: v })}
        />
        <TextSetting id="default-desc" label="Default work description" value={s.app.defaultDescription}
          placeholder="e.g. Client support"
          hint="Pre-filled when you finish a session. You can always change it."
          onChange={(v) => set('app', { defaultDescription: v })} />
      </SettingsSection>

      <RemindersSection />

      {install.standalone && <InstallSection />}

      <DataSection />
    </div>
  )
}
