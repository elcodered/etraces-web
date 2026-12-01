import Dashboard from './Dashboard.jsx'
import PaymentOrderWorkspace from '../components/PaymentOrderWorkspace.jsx'

export default function PaymentOrders() {
  return <Dashboard title="Orders of Payment"><main id="dashboard-main" className="payment-page"><a href="/dashboard#online-services">← Back to online services</a><PaymentOrderWorkspace /></main></Dashboard>
}
