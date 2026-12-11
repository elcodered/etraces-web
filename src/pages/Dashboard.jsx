import { paymentStatus } from '../lib/paymentOrders.js'
import AccountAvatar from '../components/AccountAvatar.jsx'
import { handleDialogClose } from '../lib/dialogEvents.js'
import CooperativeAccountProfile from '../components/CooperativeAccountProfile.jsx'
import { useEffect, useRef, useState } from 'react'
import seal from '../assets/images/Butuan_logo.png'
import Icon from '../components/PortalIcon.jsx'
import TricycleRide from '../components/TricycleRide.jsx'
import RouteMapPreview from '../components/RouteMapPreview.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { api, useAuth, signOut } from '../lib/auth'
import { bookingReference, bookingDate, bookingTime, inspectionRemark } from '../lib/inspectionBooking.js'
import { mapApplication } from '../lib/franchise'
import './Dashboard.css'

const franchiseTypes = [
  { id: 'new', title: 'Application for New Franchise', description: 'Start a new franchise application.', icon: 'document' },
  { id: 'renewal', title: 'Application for Renewal of Franchise', description: 'Renew an existing tricycle franchise.', icon: 'clock' },
  { id: 'substitution', title: 'Application for Dropping and Substitution', description: 'Apply for dropping and substitution.', icon: 'permit' },
  { id: 'nau', title: 'Application for Completion of NAU', description: 'Start your completion of NAU application.', icon: 'check' },
]
const services = [
  { id: 'franchise', icon: 'document', title: 'Franchise Application', description: 'Start a new franchise application, renew your franchise, or access regulatory services.', action: 'Apply for a franchise', category: 'APPLICATIONS', color: 'blue' },
  { id: 'permit', icon: 'permit', title: 'Special Permit Applications', description: 'Request a special permit for your cooperative’s tricycle operations.', action: 'Request a permit', category: 'PERMITS', color: 'teal' },
  { id: 'inspection', icon: 'inspection', title: 'Booking Tricycle Inspection', description: 'Request an appointment for your tricycle’s roadworthiness inspection.', action: 'Book an inspection', category: 'INSPECTION BOOKING', color: 'violet' },
  { id: 'payment', icon: 'receipt', title: 'Issuance of Order of Payment', description: 'Request Fare Matrix and Franchise Verification payment orders, download issued orders, and submit receipts for verification.', action: 'Request an Order of Payment', category: 'PAYMENT ORDERS', color: 'blue' },
]


export default function Dashboard({ children, title = 'Client Dashboard', activePage }) {
  const user = useAuth()
  const [logoutError, setLogoutError] = useState('')
  const [panel, setPanel] = useState(null)
  const [franchiseType, setFranchiseType] = useState('')
  const [notice, setNotice] = useState('')
  const [activityFilter, setActivityFilter] = useState('All requests')
  const [applications, setApplications] = useState([])
  const [inspectionBookings, setInspectionBookings] = useState([])
  const [paymentOrders, setPaymentOrders] = useState([])
  const [drafts, setDrafts] = useState([])
  const [activityError, setActivityError] = useState('')
  const [activityLoading, setActivityLoading] = useState(!children)
  const isHome = !children
  useEffect(() => {
    if (!isHome) return
    let active = true
    Promise.all([api('/franchise/applications'), api('/franchise/drafts'), api('/inspection/bookings'), api('/payment-orders')]).then(([result, saved, inspections, payments]) => { if (active) { setApplications(result.applications.map(mapApplication)); setDrafts(saved.drafts); setInspectionBookings(inspections.bookings); setPaymentOrders(payments.orders) } }).catch((error) => { if (active) setActivityError(error.message) }).finally(() => { if (active) setActivityLoading(false) })
    return () => { active = false }
  }, [isHome])
  const filteredApplications = activityFilter === 'All requests' ? applications : activityFilter === 'Franchise applications' ? applications.filter((item) => item.application_type !== 'special_permit') : activityFilter === 'Special permits' ? applications.filter((item) => item.application_type === 'special_permit') : []
  const filteredPayments = ['All requests', 'Orders of Payment'].includes(activityFilter) ? paymentOrders : []
  const filteredInspections = ['All requests', 'Inspections'].includes(activityFilter) ? inspectionBookings : []
  const dialog = useRef(null)
  const dropdown = useRef(null)

  useEffect(() => {
    document.title = `${title} | TRACES`
    function closeDropdown(event) {
      if (dropdown.current && !dropdown.current.contains(event.target)) dropdown.current.open = false
    }
    function onEscape(event) {
      if (event.key === 'Escape' && dropdown.current) dropdown.current.open = false
    }
    document.addEventListener('pointerdown', closeDropdown)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('pointerdown', closeDropdown)
      document.removeEventListener('keydown', onEscape)
    }
  }, [title])

  function openPanel(id) {
    if (id === 'payment') { window.location.assign('/payment-orders'); return }
    if (id === 'complaint') { window.location.assign('/e-sumbong'); return }
    if (id === 'inspection') { window.location.assign('/inspections/book'); return }
    setPanel(id)
    setNotice('')
    if (id === 'franchise') setFranchiseType('')
    if (dropdown.current) dropdown.current.open = false
    dialog.current.showModal()
  }

  const currentService = services.find((service) => service.id === panel)
  const panelTitle = panel === 'profile' ? 'Your cooperative account' : panel === 'complaint' ? 'E-Sumbong' : currentService?.title

  return (
    <div className="traces-dashboard">
      <a className="dash-skip" href="#dashboard-main">Skip to dashboard</a>
      <div className="dash-preview">TRACES Client Portal <span>·</span> New franchise applications are now available</div>
      <header className="dash-header">
        <div className="dash-header-inner">
          <div className="dash-brand-group">
          <a className="dash-brand" href="/dashboard" aria-label="TRACES dashboard home">
            <span className="dash-seal"><img src={seal} alt="City Government of Butuan seal" /></span>
            <span><strong>TRACES<span className="dash-brand-divider"> / </span><span className="dash-brand-caption">CLIENT PORTAL</span></strong><small>City Government of Butuan</small></span>
          </a>
          <TricycleRide compact />
          </div>
          <nav className="dash-nav" aria-label="Main navigation">
            <a className={!children ? 'dash-nav-active' : undefined} href="/dashboard" aria-current={!children ? 'page' : undefined}><Icon name="permit" />Dashboard</a>
            <a href="/dashboard#online-services" aria-label="Online services"><Icon name="document" /><span className="dash-nav-desktop-label">Online services</span><span className="dash-nav-mobile-label">Services</span></a>
            <a href="/dashboard#my-activity" aria-label="My activity"><Icon name="clock" /><span className="dash-nav-desktop-label">My activity</span><span className="dash-nav-mobile-label">Activity</span></a>
            <a className={activePage === 'trp' ? 'dash-nav-active' : undefined} href="/dashboard/trp" aria-label="TRP route finder" aria-current={activePage === 'trp' ? 'page' : undefined}><Icon name="road" /><span className="dash-nav-desktop-label">TRP route finder</span><span className="dash-nav-mobile-label">Routes</span></a>
          </nav>
          <details className="dash-account" ref={dropdown}>
            <summary><AccountAvatar user={user} className="dash-avatar" /><span className="dash-account-copy"><small>Logged in as</small><strong>{user.name}</strong></span><Icon name="chevron" /></summary>
            <div className="dash-account-menu">
              <div className="dash-menu-identity"><strong>{user.name}</strong><span>{user.cooperative_name}</span><span className="dash-approved"><Icon name="check" /> Approved account</span></div>
              <button type="button" onClick={() => openPanel('profile')}><Icon name="user" /> My account</button>
              <ThemeToggle />
              <button type="button" onClick={() => signOut().catch((error) => setLogoutError(error.message))}><Icon name="logout" /> Sign out</button>{logoutError && <p role="alert">{logoutError}</p>}
            </div>
          </details>
        </div>
      </header>

      {children || <main id="dashboard-main">
        <section className="dash-hero" aria-labelledby="welcome-title">
          <div className="dash-hero-inner">
            <div className="dash-hero-copy">
              <h1 id="welcome-title">Your next journey<br />starts with <em>TRACES.</em></h1>
              <p>Tricycle Regulatory Applications, Complaints &amp; E-Inspection System</p>
              <a className="dash-button dash-primary" href="#online-services">Explore online services <Icon name="arrow" /></a>
              <TricycleRide />
            </div>
            <RouteMapPreview />
          </div>
        </section>

        <div className="dash-content">
          <section id="online-services" className="dash-services" aria-labelledby="services-title">
            <div className="dash-section-heading"><div><span className="dash-eyebrow">AT YOUR SERVICE</span><h2 id="services-title">What would you like to do?</h2><p>Access your cooperative’s regulatory services in one place.</p></div><span className="dash-section-caption">Simple. Accessible. Connected.</span></div>
            <div className="dash-service-grid">
              {services.map((service, index) => (
                <article className={`dash-service dash-service-${service.color}`} key={service.id}>
                  <div className="dash-service-top"><span className="dash-service-icon"><Icon name={service.icon} /></span><span className="dash-service-number">0{index + 1}</span></div>
                  <span className="dash-service-category">{service.category}</span><h3>{service.title}</h3><p>{service.description}</p>
                  <button type="button" onClick={() => openPanel(service.id)}>{service.action}<span><Icon name="arrow" /></span></button>
                </article>
              ))}
            </div>
          </section>

          <section className="dash-complaint" aria-labelledby="complaint-title">
            <div className="dash-complaint-icon"><Icon name="message" /></div>
            <div className="dash-complaint-copy"><h2 id="complaint-title">May reklamo ka? <span><i>e</i>-Sumbong mo!</span></h2><p>Help make our roads better. Share concerns about tricycle operations and transportation services.</p></div>
            <button className="dash-button" type="button" onClick={() => openPanel('complaint')}>Go to E-Sumbong <Icon name="arrow" /></button>
          </section>

          <section id="my-activity" className="dash-activity" aria-labelledby="activity-title">
            <div className="dash-activity-heading"><div><span className="dash-eyebrow">KEEP THINGS MOVING</span><h2 id="activity-title">My activity</h2></div><label className="dash-filter">Show<select value={activityFilter} onChange={(event) => setActivityFilter(event.target.value)}>{['All requests', 'Franchise applications', 'Special permits', 'Inspections', 'Orders of Payment'].map((filter) => <option key={filter}>{filter}</option>)}</select></label></div>
            {['All requests', 'Franchise applications', 'Special permits'].includes(activityFilter) && drafts.some((draft) => activityFilter === 'All requests' || (activityFilter === 'Special permits') === (draft.application_type === 'special_permit')) && <div className="dash-drafts"><h3>Continue an application</h3><p>Your drafts are saved privately and have not been submitted.</p><div className="dash-client-applications">{drafts.filter((draft) => activityFilter === 'All requests' || (activityFilter === 'Special permits') === (draft.application_type === 'special_permit')).map((draft) => {
              const service = { special_permit: { title: 'Special Permit', path: 'special-permit' }, new: { title: 'New Franchise', path: 'new-franchise' }, renewal: { title: 'Renewal of Franchise', path: 'renewal' }, dropping_substitution: { title: 'Dropping and Substitution', path: 'dropping-substitution' } }[draft.application_type]
              return service && <div className="dash-draft-row" key={draft.id}><div className="dash-draft-info"><strong>{service.title}</strong><small>Draft · Step {draft.step + 1} of 4{draft.route_code ? ` · Route ${draft.route_code}` : ''}</small></div><a className="dash-button dash-primary dash-draft-continue" href={`/applications/${service.path}`} aria-label={`Continue ${service.title} application`}>Continue application <Icon name="arrow" /></a></div>
            })}</div></div>}
            {activityError ? <p className="dash-service-notice" role="alert">{activityError} <button type="button" onClick={() => window.location.reload()}>Retry</button></p> : activityLoading ? <p role="status">Loading your applications…</p> : (filteredApplications.length || filteredInspections.length || filteredPayments.length) ? <div className="dash-client-applications">{filteredPayments.map((order) => <a key={order.reference} href={`/payment-orders?request=${encodeURIComponent(order.reference)}`}><span><strong>{order.order_number || order.reference}</strong><small>{order.kind_label} · {order.application_reference}</small></span><span className="dash-application-status">{paymentStatus(order)}</span><Icon name="arrow" /></a>)}{filteredApplications.map((application) => <a key={application.id} href={`/applications/${encodeURIComponent(application.id)}`} aria-label={`View application ${application.id}`}><span><strong>{application.id}</strong><small>{application.type} · Route {application.route} · {application.count} units</small></span><span className={`dash-application-status dash-application-${application.status.toLowerCase().replaceAll(' ', '-')}`}>{application.status}</span><Icon name="arrow" /></a>)}{filteredInspections.map((booking) => <a key={booking.reference} href={`/inspections/book#inspection-${booking.reference}`}><span><strong>{bookingReference(booking)}</strong><small>{booking.purpose_label} · {bookingDate(booking.requested_date)} · {booking.appointment_time ? bookingTime(booking.appointment_time) : 'Time not set'}</small>{booking.outcome_message && <small>{booking.outcome_message}</small>}</span><span className="dash-application-status">{inspectionRemark(booking)}</span><Icon name="arrow" /></a>)}</div> : <div className="dash-empty" role="status"><span><Icon name="clock" /></span><h3>No {activityFilter === 'All requests' ? 'applications' : activityFilter.toLowerCase()} yet</h3><p>Your submitted applications and review updates will appear here.</p><a href="#online-services">Browse online services <Icon name="arrow" /></a></div>}
          </section>

          <section className="dash-help" aria-label="Help and support"><span className="dash-help-icon"><Icon name="mail" /></span><div><h3>Need a hand getting started?</h3><p>The CTTMD team is here to help with your cooperative’s concerns.</p></div><a href="mailto:cttmd@butuan.gov.ph">Contact CTTMD <Icon name="arrow" /></a></section>
        </div>
      </main>}

      <footer className="dash-footer"><div className="dash-footer-inner"><div className="dash-footer-brand"><span className="dash-seal"><img src={seal} alt="" /></span><div><strong>City Government of Butuan</strong><p>City Transportation and Traffic Management Department</p><small>TRACES · Connecting services. Moving forward.</small></div></div><div><strong>Visit us</strong><p>City Hall Building, J.P. Rosales Avenue<br />Doongan, Butuan City</p></div><div><strong>Stay connected</strong><a href="mailto:cttmd@butuan.gov.ph">cttmd@butuan.gov.ph</a><a href="https://www.facebook.com/ButuanCTTMD" target="_blank" rel="noreferrer">CTTMD Facebook ↗</a></div></div><div className="dash-footer-bottom">TRACES Client Portal <span>City of Butuan · CTTMD</span></div></footer>

      <dialog ref={dialog} className={`dash-dialog${panel === 'franchise' ? ' dash-franchise-dialog' : ''}`} aria-labelledby="service-panel-title" onClose={(event) => handleDialogClose(event, () => setPanel(null))} onClick={(event) => { if (event.target === dialog.current) dialog.current.close() }}>
        <div className="dash-dialog-inner"><button className="dash-dialog-close" type="button" aria-label="Close panel" onClick={() => dialog.current.close()}><Icon name="close" /></button><span className="dash-eyebrow">TRACES CLIENT PORTAL</span><h2 id="service-panel-title">{panelTitle}</h2>
          {panel === 'profile' ? <CooperativeAccountProfile /> : <><p>{panel === 'complaint' ? 'Report concerns about tricycle operations and transportation services.' : panel === 'franchise' ? 'Choose the service that matches your cooperative’s application.' : currentService?.description}</p><form onSubmit={(event) => {
            event.preventDefault()
            if (panel === 'permit') { window.location.assign('/applications/special-permit'); return }
            if (panel === 'franchise' && !franchiseType) return
            if (panel === 'franchise' && franchiseType === 'new') {
              window.location.assign('/applications/new-franchise')
              return
            }
            if (panel === 'franchise' && franchiseType === 'substitution') { window.location.assign('/applications/dropping-substitution'); return }
            if (panel === 'franchise' && franchiseType === 'renewal') { window.location.assign('/applications/renewal'); return }
            const selected = franchiseTypes.find((type) => type.id === franchiseType)
            setNotice(panel === 'franchise' ? `${selected.title}: this application form is being prepared. Your request has not been submitted.` : 'This service is being prepared. Your request has not been submitted.')
          }}>
            {panel === 'franchise' && (
              <fieldset className="dash-franchise-options">
                <legend>Application type <span>Select one to continue</span></legend>
                <div className="dash-franchise-grid">
                  {franchiseTypes.map((type) => (
                    <label key={type.id} className={`dash-franchise-choice${franchiseType === type.id ? ' is-selected' : ''}`}>
                      <input type="radio" name="franchiseType" value={type.id} required checked={franchiseType === type.id} onChange={() => { setFranchiseType(type.id); setNotice('') }} aria-describedby={`franchise-${type.id}-description`} />
                      <span className="dash-franchise-choice-top"><span className="dash-franchise-choice-icon"><Icon name={type.icon} /></span><span className="dash-franchise-radio" aria-hidden="true" /></span>
                      <strong>{type.title}</strong>
                      <span className="dash-franchise-choice-description" id={`franchise-${type.id}-description`}>{type.description}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {panel === 'permit' && <label>Cooperative<input value={user.cooperative_name} readOnly /></label>}
            {panel === 'inspection' && <label>Inspection service<select defaultValue="Request an inspection schedule"><option>Request an inspection schedule</option><option>View inspection requirements</option><option>Check inspection status</option></select></label>}
            <p className="dash-panel-note">{panel === 'permit' || (panel === 'franchise' && ['new', 'substitution', 'renewal'].includes(franchiseType)) ? 'Continue to the application page to encode units and upload requirements.' : 'This service is being prepared.'}</p>{notice && <p className="dash-service-notice" role="status">{notice}</p>}<div className="dash-dialog-actions"><button className="dash-button dash-outline" type="button" onClick={() => dialog.current.close()}>Close</button><button className="dash-button dash-primary" type="submit" disabled={panel === 'franchise' && !franchiseType}>{panel === 'complaint' ? 'Check availability' : 'Continue'}<Icon name="arrow" /></button></div>
          </form></>}
        </div>
      </dialog>
    </div>
  )
}
