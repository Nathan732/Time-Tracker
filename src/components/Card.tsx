import type { HTMLAttributes } from 'react'

export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-card border border-line bg-card p-5 shadow-card animate-fade-up ${className}`}
      {...rest}
    />
  )
}

/** Small uppercase label used above values inside cards. */
export function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-medium uppercase tracking-wider text-muted">
      {children}
    </p>
  )
}
