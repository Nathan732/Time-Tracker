import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { UpdatePrompt } from './components/UpdatePrompt'
import { Home } from './pages/Home'
import { Invoices } from './pages/Invoices'
import { InvoiceDetail } from './pages/invoices/InvoiceDetail'
import { NewInvoice } from './pages/invoices/NewInvoice'
import { Settings } from './pages/Settings'
import { Timesheet } from './pages/Timesheet'
import { InvoicesProvider } from './state/InvoicesContext'
import { PaymentDetailsProvider } from './state/PaymentDetailsContext'
import { SessionsProvider } from './state/SessionsContext'
import { SettingsProvider } from './state/SettingsContext'

// HashRouter keeps routing working on GitHub Pages without server rewrites.
export default function App() {
  return (
    <SettingsProvider>
      <SessionsProvider>
        <InvoicesProvider>
          <PaymentDetailsProvider>
            <HashRouter>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Home />} />
                  <Route path="timesheet" element={<Timesheet />} />
                  <Route path="invoices" element={<Invoices />} />
                  <Route path="invoices/new" element={<NewInvoice />} />
                  <Route path="invoices/:id" element={<InvoiceDetail />} />
                  <Route path="settings" element={<Settings />} />
                </Route>
              </Routes>
            </HashRouter>
            <UpdatePrompt />
          </PaymentDetailsProvider>
        </InvoicesProvider>
      </SessionsProvider>
    </SettingsProvider>
  )
}
