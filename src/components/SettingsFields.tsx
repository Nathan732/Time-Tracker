import { useState, type ReactNode } from 'react'
import { Card } from './Card'
import { Field, inputClass } from './Field'

export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <Card>
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </Card>
  )
}

interface TextProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  type?: 'text' | 'email' | 'tel'
  placeholder?: string
  autoComplete?: string
  multiline?: boolean
  maxLength?: number
}

export function TextSetting({
  id,
  label,
  value,
  onChange,
  hint,
  type = 'text',
  placeholder,
  autoComplete,
  multiline,
  maxLength = 200,
}: TextProps) {
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      {multiline ? (
        <textarea
          id={id}
          className={`${inputClass} min-h-24 resize-none`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={500}
        />
      ) : (
        <input
          id={id}
          type={type}
          className={inputClass}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={maxLength}
        />
      )}
    </Field>
  )
}

export function SelectSetting<T extends string | number>({
  id,
  label,
  value,
  options,
  onChange,
  hint,
}: {
  id: string
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  hint?: string
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <select
        id={id}
        className={inputClass}
        value={String(value)}
        onChange={(e) => {
          const picked = options.find((o) => String(o.value) === e.target.value)
          if (picked) onChange(picked.value)
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function SegmentedSetting<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label}>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <div className="flex rounded-2xl bg-line/60 p-1">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={`min-h-10 flex-1 rounded-xl px-3 text-sm font-semibold transition ${
              o.value === value ? 'bg-card text-ink shadow-sm' : 'text-muted'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

type Parsed<T> = { ok: true; value: T } | { ok: false }

interface CommittedProps<T> {
  id: string
  label: string
  value: T
  format: (value: T) => string
  parse: (text: string) => Parsed<T>
  onCommit: (value: T) => void
  errorText: string
  hint?: string
  prefix?: string
  placeholder?: string
  inputMode?: 'decimal' | 'numeric'
}

/**
 * A field whose text can be temporarily invalid while typing ("25." or empty).
 * It saves as soon as the text is valid, and tidies the formatting on blur.
 */
export function CommittedSetting<T>({
  id,
  label,
  value,
  format,
  parse,
  onCommit,
  errorText,
  hint,
  prefix,
  placeholder,
  inputMode,
}: CommittedProps<T>) {
  // null = not being edited, so show the saved value.
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? format(value)
  const invalid = draft !== null && !parse(draft).ok

  return (
    <Field label={label} htmlFor={id} hint={invalid ? undefined : hint}>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted">
            {prefix}
          </span>
        )}
        <input
          id={id}
          className={`${inputClass} ${prefix ? 'pl-8' : ''} ${invalid ? 'border-danger' : ''}`}
          value={shown}
          inputMode={inputMode}
          placeholder={placeholder}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={(e) => {
            setDraft(e.target.value)
            const parsed = parse(e.target.value)
            if (parsed.ok) onCommit(parsed.value)
          }}
          onBlur={() => {
            if (draft !== null && parse(draft).ok) setDraft(null)
          }}
        />
      </div>
      {invalid && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-danger">
          {errorText}
        </p>
      )}
    </Field>
  )
}
