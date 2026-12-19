import { useEffect, type ReactNode } from 'react'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  /** Centered dialog instead of a bottom sheet (used for confirmations). */
  centered?: boolean
  /** Set false for forms, so a stray tap outside can't discard edits. */
  closeOnBackdrop?: boolean
}

/** Bottom sheet on phones, centered card on larger screens. */
export function Sheet({
  title,
  onClose,
  children,
  centered = false,
  closeOnBackdrop = true,
}: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  return (
    <div
      className={`fixed inset-0 flex justify-center bg-black/40 backdrop-blur-sm ${
        centered ? 'z-[60] items-center p-4' : 'z-50 items-end md:items-center md:p-4'
      }`}
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md animate-fade-up overflow-y-auto bg-card shadow-2xl ${
          centered
            ? 'rounded-card p-6'
            : 'max-h-[92dvh] rounded-t-[2rem] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:rounded-card'
        }`}
      >
        <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
        {children}
      </div>
    </div>
  )
}
