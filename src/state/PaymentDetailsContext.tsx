import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { EMPTY_PAYMENT, type PaymentDetails } from '../lib/paymentDetails'

interface PaymentDetailsApi {
  details: PaymentDetails
  setDetails: (next: PaymentDetails) => void
  clear: () => void
}

const PaymentDetailsContext = createContext<PaymentDetailsApi | null>(null)

/**
 * Holds bank/payment details in memory for the current app session ONLY.
 * Nothing here is written to IndexedDB, localStorage, or any backup: closing
 * or reloading the app forgets it. This is deliberate.
 */
export function PaymentDetailsProvider({ children }: { children: ReactNode }) {
  const [details, setDetails] = useState<PaymentDetails>(EMPTY_PAYMENT)
  const clear = useCallback(() => setDetails(EMPTY_PAYMENT), [])
  const value = useMemo(() => ({ details, setDetails, clear }), [details, clear])
  return <PaymentDetailsContext.Provider value={value}>{children}</PaymentDetailsContext.Provider>
}

export function usePaymentDetails(): PaymentDetailsApi {
  const ctx = useContext(PaymentDetailsContext)
  if (!ctx) throw new Error('usePaymentDetails must be used inside PaymentDetailsProvider')
  return ctx
}
