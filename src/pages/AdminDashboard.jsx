import PaymentOrderWorkspace from '../components/PaymentOrderWorkspace.jsx'
import ApplicationReview from '../components/ApplicationReview.jsx'
import { canEvaluateApplication } from '../lib/applicationReview.js'
import AccountAvatar from '../components/AccountAvatar.jsx'
import { handleDialogClose } from '../lib/dialogEvents.js'
import CooperativeAccountChange from '../components/CooperativeAccountChange.jsx'
import AccountAuditTrail from '../components/AccountAuditTrail.jsx'
import { accountAction } from '../lib/accountApproval.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import SpecialPermitProcessingControl from '../components/SpecialPermitProcessingControl.jsx'
import Icon from '../components/PortalIcon.jsx'
import AddFranchiseUnit from '../components/AddFranchiseUnit.jsx'
import ReportsGeneration from '../components/ReportsGeneration.jsx'
import OperationalUnitRequests from '../components/OperationalUnitRequests.jsx'
import UserRoleManagement from '../components/UserRoleManagement.jsx'
import EditProfileDialog from '../components/EditProfileDialog.jsx'
import ChangePasswordDialog from '../components/ChangePasswordDialog.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { AdminDocumentReview } from '../components/DocumentCompliance'
import DocumentPreview from '../components/DocumentPreview.jsx'
import GisRouteManagement from '../components/GisRouteManagement.jsx'
import ComplaintManagement from '../components/ComplaintManagement.jsx'
import InspectionBookingManagement from '../components/InspectionBookingManagement.jsx'
import RoutePlanningWorkspace from '../components/RoutePlanningWorkspace.jsx'
import TravelDemandExplorer from '../components/TravelDemandExplorer.jsx'
import RouteFleetDialog, { AuthorizedUnitsEditor, OperationalUnitsEditor } from '../components/RouteFleetDialog.jsx'
import seal from '../assets/images/Butuan_logo.png'
import { mapApplication, documentStatus } from '../lib/franchise'
import { api, useAuth, signOut } from '../lib/auth'
import './Dashboard.css'
import './AdminDashboard.css'

const sections = [
  ['Overview', 'inspection'], ['Reports Generation', 'document'], ['Cooperatives', 'user'], ['User roles', 'user'], ['Applications', 'document'],
  ['Routes', 'arrow'], ['Unit change requests', 'document'], ['GIS Route Management', 'permit'], ['Route Planning', 'arrow'], ['Travel Demand Explorer', 'arrow'],
  ['Orders of Payment', 'receipt'], ['Special permits', 'permit'], ['Inspections', 'inspection'], ['Complaints', 'message'], ['Activity log', 'clock'],
]
const routeSubsections = ['GIS Route Management', 'Route Planning', 'Travel Demand Explorer']
const pendingStatuses = ['Awaiting review', 'In review', 'Needs changes']
const applicationViews = ['Applications', 'Units & OR/CR', 'Documents']
function visibleSectionsForRole(role) {
  return sections.filter(([label]) => role === 'admin' || (role === 'inspector' ? label === 'Inspections' : ['Applications', 'Orders of Payment', 'Special permits', 'Routes', 'Unit change requests', 'Activity log'].includes(label)))
}

const sectionSlug = (label) => label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')

function sectionFromUrl(role) {
  const allowed = visibleSectionsForRole(role).map(([label]) => label)
  if (allowed.includes('Applications')) allowed.push(...applicationViews)
  const requested = new URL(window.location.href).searchParams.get('section')
  return allowed.find((label) => sectionSlug(label) === requested)
    || (role === 'inspector' ? 'Inspections' : role === 'evaluator' ? 'Applications' : 'Overview')
}

const statusClass = (status) => ({ Approved: 'green', Completed: 'green', 'Awaiting review': 'amber', 'In review': 'blue', 'Needs changes': 'orange', Rejected: 'red', Missing: 'red', NC: 'red', Reviewed: 'amber', Attached: 'blue' })[status] || 'blue'
function Badge({ status }) { return <span className={`admin-badge admin-badge-${statusClass(status)}`}>{status}</span> }

function mapAccount(user) {
  const status = { pending: 'Awaiting review', in_review: 'In review', approved: 'Approved', revision: 'Needs changes', rejected: 'Rejected' }[user.status]
  return { id: `COOP-${user.id}`, apiId: user.id, name: user.cooperative_name, registration: user.registration_number, representative: user.name, email: user.email, contact: user.contact_number, status, submitted: user.created_at.slice(0, 10), reviewedAt: user.reviewed_at, reviewNotes: user.review_notes, auditTrail: user.account_audit_trail || [], accountChange: user.account_change, profile_photo_url: user.profile_photo_url,
    documents: user.documents.map((doc) => ({ ...doc, id: `${user.id}-${doc.key}`, filename: doc.available ? 'Private verification document' : null, reviewed: doc.reviewed })) }
}

export default function AdminDashboard() {
  const administrator = useAuth()
  const accessRole = administrator.access_role || administrator.role
  const isAdministrator = accessRole === 'admin'
  const visibleSections = visibleSectionsForRole(accessRole)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(accessRole !== 'inspector')
  const [saving, setSaving] = useState(false)
  const [savingRoute, setSavingRoute] = useState('')
  const [fleetRouteCode, setFleetRouteCode] = useState(null)
  const [section, setSection] = useState(() => sectionFromUrl(accessRole))
  const [routeMenuOpen, setRouteMenuOpen] = useState(() => section === 'Routes' || routeSubsections.includes(section))
  const isApplicationView = applicationViews.includes(section)
  const sidebarSection = isApplicationView ? 'Applications' : section
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [cooperatives, setCooperatives] = useState([])
  const [applications, setApplications] = useState([])
  const [routes, setRoutes] = useState([])
  const updateFleetCount = useCallback((code, count, approvedOperationalUnits) => {
    setRoutes((items) => items.map((item) => item.code === code ? { ...item, existingUnitCount: count, ...(approvedOperationalUnits !== undefined ? { approvedOperationalUnits } : {}) } : item))
  }, [])
  const [requests] = useState([])
  const [selection, setSelection] = useState(null)
  const [previewDocument, setPreviewDocument] = useState(null)
  const [detailTab, setDetailTab] = useState('Details')
  const [decision, setDecision] = useState('')
  const [note, setNote] = useState('')
  const [feedback, setFeedback] = useState('')
  const dialog = useRef(null)
  const menu = useRef(null)
  const passwordDialog = useRef(null)
  const profileDialog = useRef(null)
  useEffect(() => {
    document.title = `${accessRole === 'inspector' ? 'Inspections' : accessRole === 'evaluator' ? 'Tricycle Evaluation' : 'Administration'} | TRACES`
    if (accessRole === 'inspector') return
    let active = true
    Promise.all([isAdministrator ? api('/admin/accounts') : Promise.resolve({ users: [] }), api('/franchise/applications'), api('/franchise/routes')]).then(([accounts, applications, routeList]) => {
      if (!active) return
      setCooperatives(accounts.users.map(mapAccount)); setApplications(applications.applications.map(mapApplication)); setRoutes(routeList.routes)
    }).catch((error) => { if (active) setLoadError(error.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [accessRole, isAdministrator])

  const coopName = (id) => cooperatives.find((coop) => coop.id === id)?.name || applications.find((app) => app.coop === id)?.cooperative?.name || id
  const accounts = cooperatives.map((record) => ({ ...record, kind: 'cooperative' }))
  const apps = applications.map((record) => ({ ...record, kind: 'application', name: coopName(record.coop) }))
  const serviceRequests = requests.map((record) => ({ ...record, serviceKind: record.kind, kind: 'request', name: coopName(record.coop) }))
  const allRecords = [...accounts, ...apps, ...serviceRequests]
  const units = applications.flatMap((app) => app.units.map((unit) => ({ ...unit, name: coopName(unit.coop), status: app.status })))
  const documents = [...accounts, ...apps].flatMap((record) => record.documents.map((doc) => ({ ...doc, ownerId: record.id, ownerKind: record.kind, name: record.kind === 'cooperative' ? record.name : coopName(record.coop), status: documentStatus(doc) })))
  const attention = allRecords.filter((record) => pendingStatuses.includes(record.status) || record.accountChange?.status === 'pending')
  const selected = selection && allRecords.find((record) => record.kind === selection.kind && record.id === selection.id)
  const decisionReasonRequired = (['Needs changes', 'Rejected'].includes(decision) || (selected?.kind === 'cooperative' && (decision === 'Approved' || ['Approved', 'Rejected'].includes(selected.status))))
  const selectedCoop = selected && (selected.kind === 'cooperative' ? selected : cooperatives.find((coop) => coop.id === selected.coop) || { name: selected.cooperative?.name, status: selected.cooperative?.status === 'approved' ? 'Approved' : selected.cooperative?.status })
  const evaluationLocked = selected?.kind === 'application' && !canEvaluateApplication(selected, administrator)
  const selectedDocs = selected?.documents || []
  const activePreview = previewDocument || selectedDocs.find((doc) => doc.url)
  const resubmissionCount = selectedDocs.reduce((count, doc) => count + (doc.resubmission_count || 0), 0)
  const requiresDocuments = selected?.kind === 'cooperative' || (selected?.kind === 'application' && ['New Franchise', 'Dropping and Substitution', 'Renewal of Franchise', 'Special Permit'].includes(selected?.type))
  const approvalBlocked = (requiresDocuments && selectedDocs.some((doc) => !doc.filename || !doc.reviewed)) || (selected?.kind === 'application' && selectedCoop?.status !== 'Approved') || (selected?.kind === 'application' && !['New Franchise', 'Dropping and Substitution', 'Renewal of Franchise', 'Special Permit'].includes(selected?.type))
  const initialEvents = cooperatives.flatMap((record) => record.auditTrail.map((entry) => ({ ...entry, id: `account-${entry.id}`, reference: record.id, kind: 'cooperative', action: accountAction(entry.action), time: new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.at)), note: entry.reason })))
  const applicationEvents = applications.flatMap((record) => (record.events || []).map((event) => ({ ...event, id: `application-event-${event.id}`, reference: record.id, kind: 'application' })))
  const activity = [...applicationEvents, ...initialEvents].sort((a, b) => (Date.parse(b.at || b.time) || 0) - (Date.parse(a.at || a.time) || 0))

  function updateCooperativeAccount(user) {
    const replacements = new Set(user.account_change?.status === 'approved' ? user.account_change.documents.map((doc) => doc.key) : [])
    setCooperatives((items) => items.map((item) => item.apiId === user.id ? mapAccount({
      ...user,
      documents: item.documents.map((doc) => ({
        ...doc,
        available: replacements.has(doc.key) || doc.available,
        url: replacements.has(doc.key) ? `/api/admin/accounts/${user.id}/documents/${doc.key}` : doc.url,
        reviewed: user.account_document_reviews?.[doc.key] ?? doc.reviewed,
      })),
    }) : item))
  }

  useEffect(() => {
    function restoreSection() {
      const next = sectionFromUrl(accessRole)
      setSection(next)
      setRouteMenuOpen(next === 'Routes' || routeSubsections.includes(next))
      setSearch('')
      setStatus('All statuses')
      setFeedback('')
    }
    window.addEventListener('popstate', restoreSection)
    return () => window.removeEventListener('popstate', restoreSection)
  }, [accessRole])

  function navigate(next) {
    const url = new URL(window.location.href)
    url.searchParams.set('section', sectionSlug(next))
    if (url.href !== window.location.href) window.history.pushState(null, '', url)
    if (next === 'Routes' || routeSubsections.includes(next)) setRouteMenuOpen(true)
    setSection(next)
    setSearch('')
    setStatus('All statuses')
    setFeedback('')
  }
  async function updateRouteStatus(route, nextStatus) {
    setSavingRoute(route.code); setFeedback('')
    try {
      const result = await api(`/admin/transport-routes/${encodeURIComponent(route.code)}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: nextStatus }) })
      setRoutes((items) => items.map((item) => item.code === result.code ? { ...item, status: result.status } : item))
      setFeedback(`${route.code} is now ${result.status}.`)
    } catch (error) { setFeedback(error.message) } finally { setSavingRoute('') }
  }
  function updateRouteAllocation(result) {
    setRoutes((items) => items.map((item) => item.code === result.code ? { ...item, authorizedUnits: result.authorizedUnits } : item))
    setApplications((items) => items.map((item) => item.application_type !== 'special_permit' && item.route === result.code ? { ...item, current_authorized_units: result.authorizedUnits } : item))
  }
  function updateOperationalLimit(result) {
    setRoutes((items) => items.map((item) => item.code === result.code ? { ...item, approvedOperationalUnits: result.approvedOperationalUnits } : item))
  }
  function openRecord(kind, id, tab = 'Details') {
    setSelection({ kind, id }); setPreviewDocument(null); setDetailTab(tab); setDecision(''); setNote(''); setFeedback('')
    dialog.current.showModal()
  }
  async function markDocument(doc, review = { reviewed: !doc.reviewed }) {
    if (selected.kind === 'application') {
      setSaving(true)
      try {
        await api(`/admin/franchise-documents/${doc.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(review) })
        const result = await api('/franchise/applications')
        setApplications(result.applications.map(mapApplication)); setFeedback('Document review saved to MySQL.')
      } catch (error) { setFeedback(error.message) } finally { setSaving(false) }
      return
    }
    setSaving(true)
    try {
      await api(`/admin/accounts/${selected.apiId}/documents/${doc.key}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reviewed: !doc.reviewed }) })
      const result = await api('/admin/accounts')
      setCooperatives(result.users.map(mapAccount)); setFeedback('Document review saved.')
    } catch (error) { setFeedback(error.message) } finally { setSaving(false) }
  }
  async function saveDecision(event) {
    event.preventDefault()
    if (!decision || saving || (decision === 'Approved' && approvalBlocked)) return
    setSaving(true)
    try {
      const serverStatus = { Approved: 'approved', 'Awaiting review': 'pending', 'In review': 'in_review', 'Needs changes': 'revision', Rejected: 'rejected' }[decision]
      await api(`/admin/${selected.kind === 'application' ? 'applications' : 'accounts'}/${selected.apiId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: serverStatus, review_notes: note.trim() || null }) })
      const [accounts, applicationList] = await Promise.all([isAdministrator ? api('/admin/accounts') : Promise.resolve({ users: [] }), api('/franchise/applications')])
      setCooperatives(accounts.users.map(mapAccount)); setApplications(applicationList.applications.map(mapApplication))
      setDecision(''); setNote(''); setFeedback('Review decision saved to MySQL. No notification email was sent.')
    } catch (error) { setFeedback(error.message) } finally { setSaving(false) }
  }

  let rows = section === 'Cooperatives' ? accounts : section === 'Applications' ? apps : section === 'Special permits' ? apps.filter((record) => record.application_type === 'special_permit') : ['Inspections', 'Complaints'].includes(section) ? serviceRequests.filter((record) => record.serviceKind === section) : section === 'Documents' ? documents : section === 'Units & OR/CR' ? units : section === 'Routes' ? routes.map((route) => ({ ...route, id: route.code, status: route.status === 'inactive' ? 'Inactive' : 'Active', units: apps.filter((application) => application.application_type !== 'special_permit' && application.route === route.code).reduce((count, application) => count + application.units.length, 0) })) : section === 'Activity log' ? activity : attention
  rows = rows.filter((row) => (status === 'All statuses' || row.status === status) && JSON.stringify(row).toLowerCase().includes(search.trim().toLowerCase()))
  const availableStatuses = section === 'Routes' ? ['Active', 'Inactive'] : section === 'Documents' ? ['Attached', 'Reviewed', 'Approved', 'NC', 'Response submitted', 'Missing'] : ['Awaiting review', 'In review', 'Needs changes', 'Approved', 'Rejected', 'Completed']
  const showStatuses = section !== 'Activity log'

  function exportView() {
    const fields = section === 'Routes' ? ['id', 'name', 'status', 'authorizedUnits', 'approvedOperationalUnits', 'existingUnitCount', 'units'] : section === 'Units & OR/CR' ? ['id', 'name', 'application', 'route', 'mv', 'body', 'plate', 'status'] : section === 'Documents' ? ['id', 'name', 'ownerId', 'label', 'filename', 'status'] : section === 'Activity log' ? ['reference', 'action', 'actor', 'time', 'note'] : ['id', 'name', 'type', 'subject', 'representative', 'email', 'route', 'count', 'status', 'submitted', 'reason_label', 'reason']
    const cell = (value) => `"${String(value ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""')}"`
    const csv = [fields.map(cell).join(','), ...rows.map((row) => fields.map((field) => cell(row[field])).join(','))].join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a'); link.href = url; link.download = `traces-${section.toLowerCase().replaceAll(' ', '-')}.csv`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    setFeedback('Filtered records exported as CSV.')
  }

  function recordTable(data) {
    return <table className="admin-table"><thead><tr><th>Reference / cooperative</th><th>Request</th><th>Submitted</th><th>Status</th><th><span className="admin-sr">Action</span></th></tr></thead><tbody>{data.map((record) => <tr key={record.id}><td><strong>{record.id}</strong><small>{record.name}</small></td><td>{record.kind === 'cooperative' ? 'Account registration' : record.type || record.subject}<small>{record.representative || (record.route ? `${record.route} · ${record.count} units` : '')}</small></td><td>{record.submitted}</td><td><Badge status={record.status} />{record.accountChange?.status === 'pending' && <small><Badge status="Account changes pending" /></small>}</td><td><button className="admin-link" onClick={() => openRecord(record.kind, record.id)}>Review <span aria-hidden="true">↗</span></button></td></tr>)}</tbody></table>
  }

  return (
    <div className="traces-dashboard admin-shell">
      {fleetRouteCode && routes.find((route) => route.code === fleetRouteCode) && <RouteFleetDialog key={fleetRouteCode} route={routes.find((route) => route.code === fleetRouteCode)} onClose={() => setFleetRouteCode(null)} onCountChanged={updateFleetCount} />}
      <a className="dash-skip" href="#admin-main">Skip to admin content</a>
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/admin"><span className="dash-seal"><img src={seal} alt="Butuan City seal" /></span><span><strong>TRACES</strong><small>ADMINISTRATION</small></span></a>
        <span className="admin-nav-label">WORKSPACE</span>
        <nav aria-label="Administration">{visibleSections.filter(([label]) => !routeSubsections.includes(label)).map(([label, icon]) => label === 'Routes' && isAdministrator ? <div className="admin-route-nav" key={label}>
          <div className={`admin-route-nav-heading${section === 'Routes' || routeSubsections.includes(section) ? ' is-active' : ''}`}>
            <button type="button" onClick={() => navigate('Routes')} aria-current={section === 'Routes' ? 'page' : undefined}><Icon name={icon} /><span>Routes</span></button>
            <button type="button" className="admin-route-nav-toggle" aria-label={routeMenuOpen ? 'Collapse route tools' : 'Expand route tools'} aria-expanded={routeMenuOpen} aria-controls="admin-route-submenu" onClick={() => setRouteMenuOpen((open) => !open)}><Icon name="chevron" /></button>
          </div>
          <div id="admin-route-submenu" className="admin-route-submenu" role="group" aria-label="Route tools" hidden={!routeMenuOpen}>{visibleSections.filter(([child]) => routeSubsections.includes(child)).map(([child, childIcon]) => <button type="button" key={child} className={section === child ? 'is-active' : ''} aria-current={section === child ? 'page' : undefined} onClick={() => navigate(child)}><Icon name={childIcon} /><span>{child}</span></button>)}</div>
        </div> : <button key={label} className={sidebarSection === label ? 'is-active' : ''} onClick={() => navigate(label)} aria-current={sidebarSection === label ? 'page' : undefined}><Icon name={icon} /><span>{label}</span>{label === 'Cooperatives' && <b>{accounts.filter((record) => record.status === 'Awaiting review' || record.accountChange?.status === 'pending').length}</b>}</button>)}</nav>
        {isAdministrator && <div className="admin-sidebar-bottom"><span className="admin-preview-dot" /> Connected to MySQL<p>Client accounts and registration documents are live.</p><a href="/signup">Open client registration ↗</a></div>}
      </aside>

      <div className="admin-workspace">
        <header className="admin-topbar"><div><span className="admin-topbar-label">CITY GOVERNMENT OF BUTUAN</span><small>City Transportation and Traffic Management Department</small></div><details ref={menu} className="admin-user"><summary><AccountAvatar user={administrator} className="admin-user-avatar" /><span><small>Logged in as</small><strong>{administrator.name}</strong></span><Icon name="chevron" /></summary><div><span>{accessRole === 'inspector' ? 'Inspection Officer' : accessRole === 'evaluator' ? 'Tricycle Evaluator' : administrator.review_role === 'department_head' ? 'Department Head' : 'Section / Division Head'}</span><ThemeToggle />{isAdministrator && <a href="/signup">Client registration ↗</a>}<button className="admin-link" type="button" onClick={() => { menu.current.open = false; profileDialog.current.showModal() }}>Edit profile</button><button className="admin-link" type="button" onClick={() => { menu.current.open = false; passwordDialog.current.showModal() }}>Change password</button><button className="admin-link" onClick={() => signOut().catch((error) => setFeedback(error.message))}>Sign out</button></div></details></header>
        <main id="admin-main" className="admin-main">
          {isAdministrator && <div className="admin-preview-banner"><span>ACCOUNTS CONNECTED</span> Client registrations, new franchise applications, unit records, private documents, and review decisions are connected. Other service forms are still being prepared.</div>}
          <div className="admin-page-heading"><div><span className="dash-eyebrow">TRACES ADMINISTRATION</span><h1>{section === 'Overview' ? 'The whole picture, at a glance.' : section === 'Travel Demand Explorer' ? 'Butuan Travel Demand Attraction Explorer' : sidebarSection}</h1><p>{section === 'Overview' ? 'Review accounts, follow applications, and keep every requirement in sight.' : section === 'Travel Demand Explorer' ? 'Explore trip production, attraction, and connections between Butuan’s barangays.' : isApplicationView ? 'Review applications, operational units, and supporting documents in one workspace.' : `Manage and inspect ${section.toLowerCase()} across the client portal.`}</p></div>{!['Reports Generation', 'Unit change requests', 'User roles', 'GIS Route Management', 'Route Planning', 'Travel Demand Explorer', 'Inspections', 'Complaints', 'Orders of Payment'].includes(section) && <button className="dash-button admin-export" onClick={exportView}><Icon name="document" /> Export view</button>}</div>

          {loadError && <p className="admin-feedback" role="alert">{loadError} <button onClick={() => window.location.reload()}>Retry</button></p>}
          {section === 'Orders of Payment' ? <PaymentOrderWorkspace staff /> : section === 'Travel Demand Explorer' && isAdministrator ? <TravelDemandExplorer /> : section === 'Reports Generation' ? <ReportsGeneration /> : section === 'Unit change requests' ? <OperationalUnitRequests onApplied={() => api('/franchise/routes').then((data) => setRoutes(data.routes)).catch((error) => setFeedback(error.message))} /> : section === 'User roles' ? <UserRoleManagement onUpdated={() => { api('/admin/accounts').then((data) => setCooperatives(data.users.map(mapAccount))).catch((error) => setLoadError(error.message)) }} /> : section === 'Complaints' ? <ComplaintManagement /> : section === 'Inspections' ? <InspectionBookingManagement /> : section === 'GIS Route Management' ? <GisRouteManagement /> : section === 'Route Planning' ? <RoutePlanningWorkspace /> : <>
          <div className="admin-stats">
            {[
              ['Cooperatives', accounts.length, `${accounts.filter((record) => record.status === 'Approved').length} approved accounts`, 'user'],
              ['Applications', apps.length, `${apps.filter((record) => pendingStatuses.includes(record.status)).length} need follow-up`, 'document'],
              ['Units & OR/CR', units.length, 'Encoded across submitted applications', 'permit'],
              ['Documents', documents.filter((doc) => doc.status === 'Missing').length, 'Missing documents to follow up', 'inspection'],
            ].filter(([label]) => isAdministrator || label !== 'Cooperatives').map(([label, count, caption, icon]) => <button className={`admin-stat${section === label ? ' is-active' : ''}`} key={label} onClick={() => { navigate(label); if (label === 'Documents') setStatus('Missing') }}><div><span>{label === 'Documents' ? 'Missing documents' : label}</span><strong>{count}</strong><small>{caption}</small></div><span className="admin-stat-icon"><Icon name={icon} /></span></button>)}
          </div>

          {section === 'Overview' && <div className="admin-overview-grid"><div className="admin-focus"><span className="dash-eyebrow">REVIEW DESK</span><h2>{attention.length} records need your attention.</h2><p>Start with account approvals, then work through applications and supporting documents.</p><button className="dash-button dash-primary" onClick={() => navigate('Cooperatives')}>Review cooperatives <Icon name="arrow" /></button></div><div className="admin-pipeline"><h3>Application pipeline <span>{apps.length} total</span></h3>{['Awaiting review', 'In review', 'Needs changes', 'Approved'].map((stage) => <button key={stage} onClick={() => { navigate('Applications'); setStatus(stage) }}><span>{stage}</span><span className="admin-pipeline-track"><i style={{ width: `${apps.filter((record) => record.status === stage).length / Math.max(apps.length, 1) * 100}%` }} /></span><b>{apps.filter((record) => record.status === stage).length}</b></button>)}</div></div>}

          {isApplicationView && <nav className="admin-application-views" aria-label="Application workspace">
            {applicationViews.map((view, index) => <button type="button" key={view} className={section === view ? 'is-active' : ''} aria-pressed={section === view} onClick={() => navigate(view)}><Icon name={index === 1 ? 'permit' : 'document'} />{view === 'Applications' ? 'All applications' : view}<span>{index === 0 ? apps.length : index === 1 ? units.length : documents.length}</span></button>)}
          </nav>}

          {section === 'Routes' && <div className="gis-actions"><button className="dash-button dash-primary" type="button" onClick={() => navigate('GIS Route Management')}>Open GIS route management <Icon name="arrow" /></button></div>}
          <section className="admin-records" aria-label={section === 'Overview' ? 'Review queue' : section}>
            <div className="admin-records-heading"><div><h2>{section === 'Overview' ? 'Your review queue' : section === 'Routes' ? 'Approved TRP route reference' : section}</h2><p>{section === 'Routes' ? `${routes.length} supplied routes · ${routes.reduce((total, route) => total + route.authorizedUnits, 0).toLocaleString('en-PH')} authorized units. Admin approves each route’s operational-unit limit. Encoders can add records only while slots remain.` : section === 'Documents' ? 'Account verification, application requirements, undertakings, and individual OR/CR records.' : `${rows.length} ${rows.length === 1 ? 'record' : 'records'} in this view`}</p></div><span className="admin-record-count">{rows.length}</span></div>
            <div className="admin-toolbar"><label className="admin-search"><Icon name="inspection" /><span className="admin-sr">Search {section}</span><input type="search" placeholder={section === 'Routes' ? 'Search route code or name…' : 'Search name, reference, route, document…'} value={search} onChange={(event) => setSearch(event.target.value)} /></label>{showStatuses && <label className="admin-filter"><span className="admin-sr">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option>All statuses</option>{availableStatuses.map((value) => <option key={value}>{value}</option>)}</select></label>}{(search || status !== 'All statuses') && <button className="admin-link" onClick={() => { setSearch(''); setStatus('All statuses') }}>Clear filters</button>}</div>
            <div className="admin-table-scroll">
              {!rows.length ? <div className="admin-empty"><Icon name="inspection" /><h3>{loading ? 'Loading accounts…' : loadError ? 'Could not load accounts' : 'No matching records yet'}</h3><p>{loadError || 'New client registrations will appear here. Try clearing your filters if needed.'}</p></div> : section === 'Routes' ? <table className="admin-table"><thead><tr><th>Route</th><th>Route name</th><th>Status</th><th>Authorized units</th><th>Approved operational limit</th><th>Operational Units</th><th>Existing fleet</th><th>Application unit records</th></tr></thead><tbody>{rows.map((route) => <tr key={route.code}><td><span className="admin-route-code">{route.code}</span></td><td>{route.name}</td><td><label className="admin-filter"><span className="admin-sr">Status for {route.code}</span><select aria-label={`Status for ${route.code}`} value={route.status.toLowerCase()} disabled={!isAdministrator || Boolean(savingRoute)} onChange={(event) => updateRouteStatus(route, event.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></label></td><td>{isAdministrator ? <AuthorizedUnitsEditor route={route} onSaved={updateRouteAllocation} onFeedback={setFeedback} /> : route.authorizedUnits}</td><td>{isAdministrator ? <OperationalUnitsEditor route={route} onSaved={updateOperationalLimit} onFeedback={setFeedback} /> : route.approvedOperationalUnits ?? 'Not available'}</td><td><strong className={route.existingUnitCount > route.approvedOperationalUnits ? 'admin-fleet-over' : ''}>{route.existingUnitCount}/{route.approvedOperationalUnits ?? '—'}</strong><small>{route.approvedOperationalUnits == null ? 'Approved limit unavailable' : route.existingUnitCount >= route.approvedOperationalUnits ? 'Limit reached' : `${route.approvedOperationalUnits - route.existingUnitCount} slots remaining`}{route.existingUnitCount > route.approvedOperationalUnits ? ' · Existing records retained' : ''}</small></td><td><button type="button" className="admin-link" onClick={() => setFleetRouteCode(route.code)}>Encode / view fleet &amp; audit ↗</button></td><td><button className="admin-link" onClick={() => { navigate('Units & OR/CR'); setSearch(route.code) }}>{route.units} units ↗</button></td></tr>)}</tbody></table> : section === 'Documents' ? <table className="admin-table"><thead><tr><th>Document</th><th>Cooperative / reference</th><th>Status</th><th>Review</th></tr></thead><tbody>{rows.map((doc) => <tr key={doc.id}><td><strong>{doc.label}</strong><small>{doc.filename || 'No attachment'}</small></td><td>{doc.name}<small>{doc.ownerId}</small></td><td><Badge status={doc.status} /></td><td><button className="admin-link" onClick={() => openRecord(doc.ownerKind, doc.ownerId, 'Documents')}>Inspect ↗</button></td></tr>)}</tbody></table> : section === 'Units & OR/CR' ? <table className="admin-table"><thead><tr><th>Body / plate</th><th>MV file</th><th>Cooperative</th><th>Route</th><th>Application</th></tr></thead><tbody>{rows.map((unit) => <tr key={unit.id}><td><strong>{unit.body}</strong><small>{unit.plate}</small></td><td>{unit.mv}</td><td>{unit.name}</td><td><span className="admin-route-code">{unit.route}</span></td><td><button className="admin-link" onClick={() => openRecord('application', unit.application, 'Units')}>{unit.application} ↗</button></td></tr>)}</tbody></table> : section === 'Activity log' ? <table className="admin-table"><thead><tr><th>Action</th><th>Reference</th><th>Actor</th><th>Time · Manila</th></tr></thead><tbody>{rows.map((entry) => <tr key={entry.id}><td><strong>{entry.action}</strong><small>{entry.note}</small></td><td><button className="admin-link" onClick={() => openRecord(entry.kind, entry.reference, 'History')}>{entry.reference} ↗</button></td><td>{entry.actor}</td><td>{entry.time}</td></tr>)}</tbody></table> : recordTable(rows)}
            </div>
          </section>
          </>}
          {feedback && !selection && <p className="admin-feedback" role="status">{feedback}</p>}
          <footer className="admin-footer">TRACES Administration <span>Client records · Documents · Review history</span></footer>
        </main>
      </div>

      <EditProfileDialog dialogRef={profileDialog} />
      <ChangePasswordDialog dialogRef={passwordDialog} accountLabel={accessRole === 'inspector' ? 'INSPECTION OFFICER' : accessRole === 'evaluator' ? 'TRICYCLE EVALUATOR' : 'ADMINISTRATOR ACCOUNT'} />
      <dialog ref={dialog} className={`admin-detail${selected?.kind === 'application' ? ' admin-detail-full' : ''}${selected && detailTab === 'Documents' ? ' admin-detail-with-preview' : ''}`} aria-labelledby="admin-detail-title" onClose={(event) => handleDialogClose(event, () => { setSelection(null); setPreviewDocument(null) })} onClick={(event) => { if (event.target === dialog.current) dialog.current.close() }}>
        {selected && <div className="admin-record-layout">{detailTab === 'Documents' && <aside className="admin-record-preview" aria-label="Document preview alongside review">{activePreview ? <DocumentPreview key={`${selected.id}-${activePreview.url}`} document={activePreview} embedded /> : <div className="admin-preview-empty"><Icon name="document" /><h2>No document available</h2><p>Uploaded documents will appear here for review.</p></div>}</aside>}<div className="admin-record-review"><div className="admin-detail-heading"><div className={selected.kind === 'cooperative' ? 'admin-cooperative-identity' : undefined}>{selected.kind === 'cooperative' ? <><AccountAvatar user={{ name: selected.name, profile_photo_url: selected.profile_photo_url }} large /><div className="admin-cooperative-copy"><h2 id="admin-detail-title">{selected.name}</h2><p className="admin-cooperative-reference"><span>Cooperative account</span><span aria-hidden="true">·</span><span>{selected.id}</span></p></div></> : <><span className="dash-eyebrow">{selected.id}</span><h2 id="admin-detail-title">{selected.type || selected.subject}</h2><span>{selectedCoop?.name}</span></>}</div><button className="admin-icon-button" aria-label="Close record" onClick={() => dialog.current.close()}><Icon name="close" /></button></div><div className="admin-detail-summary"><Badge status={selected.status} /><span>Submitted {selected.created_at ? new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(selected.created_at)) : selected.submitted}</span><span className="admin-demo-tag">Registered account</span>{resubmissionCount > 0 && <span className="document-resubmitted-badge">Document resubmissions: {resubmissionCount}</span>}</div>
          <div className="admin-detail-tabs" aria-label="Record sections">{['Details', ...(selected.kind === 'application' ? ['Review & decision'] : []), 'Documents', ...(selected.kind === 'cooperative' && selected.accountChange ? ['Account changes'] : []), ...(selected.kind === 'application' ? ['Units'] : []), 'History'].map((tab) => <button key={tab} className={detailTab === tab ? 'is-active' : ''} onClick={() => setDetailTab(tab)} aria-pressed={detailTab === tab}>{tab}{tab === 'Documents' ? ` (${selectedDocs.length})` : ''}</button>)}</div>
          <div className="admin-detail-content">
            {detailTab === 'Review & decision' && selected.kind === 'application' && <ApplicationReview key={selected.id} application={selected} onSaved={(record) => setApplications((items) => items.map((item) => item.apiId === record.id ? mapApplication(record) : item))} />}
            {detailTab === 'Details' && <><section className="admin-review-section"><h3>Cooperative &amp; representative</h3><dl className="admin-definition">{[['Cooperative name', selectedCoop?.name], ['Registration / accreditation no.', selectedCoop?.registration || 'Not provided'], ['Authorized representative', selectedCoop?.representative], ['Official email', selectedCoop?.email], ['Contact number', selectedCoop?.contact], ['Account status', selectedCoop?.status]].map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>{selected.kind === 'application' && <section className="admin-review-section"><h3>Route application</h3><dl className="admin-definition">{[['Application type', selected.type], ...(selected.application_type === 'dropping_substitution' ? [['Franchise Ordinance No.', selected.franchise_number], ...(selected.reason ? [['Reason', selected.reason]] : [])] : []), ['Route applied', selected.route], ['Route name', selected.route_name], ['Authorized units', selected.current_authorized_units ?? selected.authorized_units ?? 'N/A'], ['Authorized units at submission', selected.authorized_units ?? 'N/A'], ...(selected.application_type === 'special_permit' ? [['Reason for application', selected.reason_label], ...(selected.reason ? [['Other reason', selected.reason]] : [])] : []), ['Proposed units', selected.count], ...(['New Franchise', 'Renewal of Franchise'].includes(selected.type) ? [['NAU undertaking', selected.count < selected.authorized_units ? 'Required — below TRP allocation' : 'Not required']] : [])].map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>}{selected.kind === 'request' && <><h3>Request details</h3><p className="admin-request-copy">{selected.details}</p><dl className="admin-definition">{[['Category', selected.category || requests.find((record) => record.id === selected.id)?.kind], ['Unit', selected.unit || 'Not provided'], ['Location', selected.location || 'Not provided']].map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><p className="admin-panel-note">These service forms are not yet implemented on the client. This record illustrates the receiving queue.</p></>}</>}
            {detailTab === 'Documents' && <><h3>Document checklist</h3><p className="admin-panel-note">The first available document opens alongside this checklist. Hover over a document heading or select Preview document to switch files. Select a previous version to compare it. Files are accessible only to authenticated administrators.</p>{!selectedDocs.length && <div className="admin-empty"><Icon name="document" /><p>No documents have been supplied for this record.</p></div>}{selectedDocs.map((doc) => <div className={`admin-document-entry${activePreview?.id === doc.id ? ' is-previewed' : ''}`} key={doc.id}><div className="admin-document" onPointerEnter={(event) => { if (event.pointerType === 'mouse' && doc.url) setPreviewDocument(doc) }} onFocusCapture={() => { if (doc.url) setPreviewDocument(doc) }}><span className="admin-document-icon"><Icon name="document" /></span><div><strong>{doc.label}</strong><small>{doc.filename || 'Required document is missing'}</small><Badge status={documentStatus(doc)} /></div>{doc.url && <button className="admin-link" type="button" onClick={() => setPreviewDocument(doc)}>Preview document</button>}{selected.kind !== 'application' && <button className="admin-link" disabled={!doc.filename || saving || ['Approved', 'Rejected'].includes(selected.status)} onClick={() => markDocument(doc)}>{doc.reviewed ? 'Reopen review' : 'Mark reviewed'}</button>}</div>{selected.kind === 'application' && <AdminDocumentReview key={`${doc.id}-${doc.review_status}-${doc.responded_at}`} document={doc} disabled={saving || evaluationLocked || selected.status === 'Approved'} onSave={markDocument} onPreview={setPreviewDocument} />}</div>)}</>}
            {detailTab === 'Units' && <><h3>Encoded operational units</h3><p className="admin-panel-note">Check each MV file, body number, plate number, and corresponding OR/CR.</p>{selected.units?.map((unit) => <div className="admin-unit" key={unit.id}><strong>{unit.body} <span>Route {unit.route}</span></strong><dl className="admin-definition"><div><dt>MV file number</dt><dd>{unit.mv}</dd></div><div><dt>Plate number</dt><dd>{unit.plate}</dd></div><div><dt>Unit to be substituted</dt><dd>{unit.replacement ? `MV ${unit.replacement.mv} · Body ${unit.replacement.body} · Plate ${unit.replacement.plate}` : 'Not applicable'}</dd></div><div><dt>OR/CR</dt><dd>{selectedDocs.find((doc) => doc.key === `orcr-${unit.id}`)?.filename || 'Not supplied in this sample workflow'}</dd></div></dl></div>)}</>}
            {detailTab === 'Account changes' && selected.kind === 'cooperative' && <CooperativeAccountChange key={selected.accountChange.id} account={selected} onSaved={updateCooperativeAccount} />}
            {detailTab === 'History' && selected.kind === 'cooperative' && <AccountAuditTrail events={selected.auditTrail} />}
            {detailTab === 'History' && selected.kind !== 'cooperative' && <><h3>{selected.kind === 'application' ? 'Application audit trail' : 'Record history'}</h3>{selected.kind === 'application' && <p className="admin-panel-note">Submission, correction notices, resubmissions, and review decisions. Times are shown in Philippine time.</p>}<ol className="admin-history">{activity.filter((entry) => entry.reference === selected.id).map((entry) => <li key={entry.id}><strong>{entry.action}</strong><p>{entry.note}</p><small>{entry.actor} · {entry.time}</small></li>)}</ol></>}
          </div>
          {isAdministrator && selected.kind === 'application' && detailTab === 'Details' && !evaluationLocked && <AddFranchiseUnit key={selected.id} application={selected} onSaved={(record) => setApplications((items) => items.map((item) => item.apiId === record.id ? mapApplication(record) : item))} />}
          {detailTab === 'Details' && ['new', 'special_permit'].includes(selected.application_type) && <SpecialPermitProcessingControl key={selected.id} application={selected} onSaved={(record) => setApplications((items) => items.map((item) => item.apiId === record.id ? mapApplication(record) : item))} />}
          {!evaluationLocked && !['Account changes', 'Review & decision'].includes(detailTab) && <div className="admin-decision"><h3>{selected.kind === 'application' ? 'Evaluation status' : 'Review decision'} <span>Saved to MySQL</span></h3>{approvalBlocked && selected.kind !== 'application' && <p className="admin-approval-hint">{selected.kind === 'application' && !['New Franchise', 'Dropping and Substitution', 'Renewal of Franchise', 'Special Permit'].includes(selected.type) ? 'Approval is unavailable until this application’s client workflow and requirements are defined.' : selected.kind === 'application' && selectedCoop?.status !== 'Approved' ? 'The cooperative account must be approved first.' : 'Review every required attachment before approving. Missing files must be supplied by the client.'}</p>}<div className="admin-decision-options">{[...(selected.kind === 'cooperative' && ['Approved', 'Rejected'].includes(selected.status) ? ['Awaiting review'] : []), 'In review', 'Needs changes', 'Rejected', selected.kind === 'request' ? 'Completed' : 'Approved'].filter((value) => (isAdministrator && selected.kind !== 'application') || ['In review', 'Needs changes'].includes(value)).filter((value) => value !== 'Approved' || selected.application_type !== 'special_permit' || selected.processing?.stage === 'completed').map((value) => <button key={value} className={decision === value ? 'is-selected' : ''} disabled={(value === 'Approved' && approvalBlocked) || selected.status === value} onClick={() => { setDecision(value); setNote(''); setFeedback('') }}>{value === 'Awaiting review' ? 'Reopen account' : value}</button>)}</div>{decision && <form onSubmit={saveDecision}><label htmlFor="admin-review-note">Review notes {decisionReasonRequired ? '(required)' : '(optional)'}</label><textarea id="admin-review-note" value={note} onChange={(event) => setNote(event.target.value)} required={decisionReasonRequired} placeholder="Record your findings or explain the corrections needed…" /><button className="dash-button dash-primary" type="submit" disabled={saving || (decisionReasonRequired && !note.trim())}>{saving ? 'Saving…' : 'Save review decision'}</button></form>}{feedback && <p className="admin-feedback" role="status">{feedback}</p>}</div>}
        </div></div>}
      </dialog>
    </div>
  )
}
