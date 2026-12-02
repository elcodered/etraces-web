import PaymentOrders from './pages/PaymentOrders.jsx'
import ComplaintTrackingPage from './pages/ComplaintTrackingPage.jsx'
import PacdDashboard from './pages/PacdDashboard.jsx'
import ESumbong from './pages/ESumbong.jsx'
import InspectionBooking from './pages/InspectionBooking.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import NewFranchise from './pages/NewFranchise.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import SessionGate from './components/SessionGate.jsx'
import ApplicationDetails from './pages/ApplicationDetails.jsx'
import GuestGuide from './pages/GuestGuide.jsx'
import TransportRoutes from './pages/TransportRoutes.jsx'

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === '/pacd/login') return <Login portal="pacd" />
  if (path === '/pacd' || path === '/pacd/dashboard') return <SessionGate role="pacd"><PacdDashboard /></SessionGate>
  if (path === '/guest') return <GuestGuide />
  if (path === '/guest/road-closure') return <GuestGuide view="road-closure" />
  if (path === '/guest/trp') return <GuestGuide view="trp" />
  if (path === '/e-sumbong/track') return <ComplaintTrackingPage />
  if (path === '/e-sumbong') return <ESumbong />
  if (path === '/payment-orders') return <SessionGate role="client"><PaymentOrders /></SessionGate>
  if (path === '/inspections/book') return <SessionGate role="client"><InspectionBooking /></SessionGate>
  if (path === '/dashboard/trp') return <SessionGate role="client"><TransportRoutes /></SessionGate>
  if (path === '/admin' || path === '/admin/dashboard') return <SessionGate role="admin"><AdminDashboard /></SessionGate>
  if (path === '/applications/dropping-substitution') return <SessionGate role="client"><NewFranchise applicationType="dropping_substitution" /></SessionGate>
  if (path === '/applications/renewal') return <SessionGate role="client"><NewFranchise applicationType="renewal" /></SessionGate>
  if (path === '/applications/new-franchise') return <SessionGate role="client"><NewFranchise /></SessionGate>
  if (path === '/applications/special-permit') return <SessionGate role="client"><NewFranchise applicationType="special_permit" /></SessionGate>
  const applicationMatch = path.match(/^\/applications\/((?:FR|NF|DS|RF|NAU|SP)-[A-Za-z0-9-]+)$/)
  if (applicationMatch) return <SessionGate role="client"><ApplicationDetails reference={applicationMatch[1]} /></SessionGate>
  if (path === '/dashboard') return <SessionGate role="client"><Dashboard /></SessionGate>
  return path === '/signup' ? <Signup /> : <Login />
}
