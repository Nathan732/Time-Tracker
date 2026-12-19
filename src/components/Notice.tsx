import type { ReactNode } from 'react'

const styles = {
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  success: 'bg-accent-soft text-accent',
} as const

interface Props {
  tone?: keyof typeof styles
  children: ReactNode
  /** Optional action button shown under the message. */
  action?: { label: string; onClick: () => void }
}

/** Inline message for warnings and errors. Announced to screen readers. */
export function Notice({ tone = 'warn', children, action }: Props) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-2xl px-4 py-3 text-sm font-medium animate-fade-up ${styles[tone]}`}
    >
      <div>{children}</div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-2 font-semibold underline underline-offset-2"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
