import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Login from './Login'
import Signup from './Signup'
import Dashboard from './Dashboard'
import Onboarding from './Onboarding'
import Category from './Category'
import Transaction from './Transaction'
import Budget from './Budget'
import Insight from './Insight'
import UPIPay from './UPIPay'
import PasswordRecovery from './PasswordRecovery'
import Payees from './Payees'
import LegalPage from './LegalPage'
import { NotificationsPage, PrivacyPage, SettingsPage, SupportPage } from './AccountTools'
import AppDialogHost from './AppDialog'
import { hasStoredSession } from './api'

function ProtectedRoute({ children }) {
  const location = useLocation()
  const [hasSession, setHasSession] = useState(hasStoredSession)

  useEffect(() => {
    const handleSessionExpired = () => setHasSession(false)
    window.addEventListener('kharcha:session-expired', handleSessionExpired)
    return () => window.removeEventListener('kharcha:session-expired', handleSessionExpired)
  }, [])

  return hasSession ? children : <Navigate to="/" replace state={{ from: location.pathname }} />
}

function App() {
  return (
    <BrowserRouter>
      <AppDialogHost />
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<PasswordRecovery />} />
        <Route path="/reset-password" element={<PasswordRecovery />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />
        <Route path="/privacy" element={<LegalPage type="privacy" />} />
        <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/category" element={<ProtectedRoute><Category /></ProtectedRoute>} />
        <Route path="/transactions" element={<ProtectedRoute><Transaction /></ProtectedRoute>} />
        <Route path="/budget" element={<ProtectedRoute><Budget /></ProtectedRoute>} />
        <Route path="/budgets" element={<ProtectedRoute><Budget /></ProtectedRoute>} />
        <Route path="/insights" element={<ProtectedRoute><Insight /></ProtectedRoute>} />
        <Route path="/upi-pay" element={<ProtectedRoute><UPIPay /></ProtectedRoute>} />
        <Route path="/payees" element={<ProtectedRoute><Payees /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/support" element={<ProtectedRoute><SupportPage /></ProtectedRoute>} />
        <Route path="/privacy-center" element={<ProtectedRoute><PrivacyPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
