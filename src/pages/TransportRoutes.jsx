import Dashboard from './Dashboard.jsx'
import GuestRouteExplorer from '../components/GuestRouteExplorer.jsx'
import Icon from '../components/PortalIcon.jsx'
import './GuestGuide.css'
import './TransportRoutes.css'

export default function TransportRoutes() {
  return <Dashboard title="TRP Route Finder" activePage="trp">
    <main id="dashboard-main" className="guest-guide client-route-guide">
      <a className="guest-text-link client-route-back" href="/dashboard"><Icon name="arrow" /> Back to dashboard</a>
      <GuestRouteExplorer isClient />
    </main>
  </Dashboard>
}
