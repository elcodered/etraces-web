import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { api } from '../lib/auth'
import Icon from './PortalIcon.jsx'
import GisRouteEditor from './GisRouteEditor.jsx'
import AutomaticGisReview from './AutomaticGisReview.jsx'
import ImageRouteMap from './ImageRouteMap.jsx'
import './GisRouteManagement.css'

const InteractiveRouteMap = lazy(() => import('./InteractiveRouteMap.jsx'))
const gisStatusLabel = (status) => ({ not_converted: 'Not converted', draft: 'Draft', processing: 'Processing', needs_review: 'Needs review', approved: 'Approved', published: 'Published', rejected: 'Rejected', archived: 'Archived' })[status] || status
const date = (value) => value ? new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'

export default function GisRouteManagement() {
  const [routes, setRoutes] = useState([])
  const [permissions, setPermissions] = useState({})
  const [catalog, setCatalog] = useState('franchise')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [selection, setSelection] = useState(null)
  const [details, setDetails] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [historical, setHistorical] = useState(null)
  const [advanced, setAdvanced] = useState(false)
  const [libraryRetry, setLibraryRetry] = useState(0)
  const refreshLibrary = useCallback(async () => {
    const result = await api('/admin/gis/routes')
    setRoutes(result.routes)
    setPermissions(result.permissions)
  }, [])
  useEffect(() => {
    let active = true
    api('/admin/gis/routes').then((result) => { if (active) { setRoutes(result.routes); setPermissions(result.permissions) } }).catch((error) => { if (active) setError(error.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [libraryRetry])

  useEffect(() => {
    if (details?.revision?.status !== 'processing') return
    let active = true
    const timer = setInterval(() => {
      api(`/admin/gis/maps/${details.map.id}`).then((result) => { if (active) { setDetails(result); if (result.revision.status !== 'processing') refreshLibrary().catch(() => {}) } }).catch((error) => { if (active) setError(error.message) })
    }, 3000)
    return () => { active = false; clearInterval(timer) }
  }, [details?.map?.id, details?.revision?.status, refreshLibrary])

  async function choose(route) {
    setSelection(route)
    setAdvanced(false)
    setDetails(null)
    setHistorical(null)
    setError('')
    setMessage('')
    if (!route.map_id) return
    setBusy(true)
    try { setDetails(await api(`/admin/gis/maps/${route.map_id}`)) } catch (error) { setError(error.message) } finally { setBusy(false) }
  }

  async function upload(event) {
    event.preventDefault()
    if (!selection) return
    const form = new FormData(event.currentTarget)
    form.set('conversion_mode', 'automatic')
    form.set('catalog', selection.catalog)
    form.set('route_code', selection.code)
    if (details?.revision) form.set('expected_revision_id', details.revision.id)
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await api('/admin/gis/uploads', { method: 'POST', body: form })
      setDetails(result)
      setSelection((route) => ({ ...route, map_id: result.map.id }))
      setHistorical(null)
      setAdvanced(false)
      setMessage('PNG uploaded. Automatic tracing has started; your preview will appear here when it is ready.')
      await refreshLibrary()
    } catch (error) { setError(error.message) } finally { setBusy(false) }
  }

  async function saveOrAct(payload, action, notes) {
    setBusy(true); setError(''); setMessage(''); setHistorical(null)
    try {
      let current = details
      if (payload) current = await api(`/admin/gis/maps/${details.map.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, expected_revision_id: details.revision.id }) })
      if (action) {
        setDetails(current)
        current = await api(`/admin/gis/maps/${current.map.id}/actions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, notes, expected_revision_id: current.revision.id }) })
      }
      setDetails(current)
      setMessage(action === 'publish' ? 'Approved map published. It is now available on route cards.' : action === 'automatic' ? 'Automatic conversion started. The preview will appear here when it is ready.' : action === 'extract' ? 'Extraction queued. This page will update when processing finishes.' : action === 'align' ? 'Alignment calculated. Check the overlay, residuals, and route direction before verification.' : action === 'archive' ? 'Map archived and withdrawn from public viewing.' : action ? `Route workflow updated: ${gisStatusLabel(current.revision.status)}.` : 'A new draft revision was saved. The published map is unchanged.')
      await refreshLibrary()
      return current
    } catch (error) {
      setError(error.message)
      throw error
    } finally { setBusy(false) }
  }

  async function viewVersion(id) {
    setBusy(true); setError('')
    try { setHistorical((await api(`/admin/gis/maps/${details.map.id}/revisions/${id}`)).revision) } catch (error) { setError(error.message) } finally { setBusy(false) }
  }

  const visible = routes.filter((route) => route.catalog === catalog && (status === 'all' || route.status === status) && `${route.code} ${route.name}`.toLowerCase().includes(query.toLowerCase()))
  return <section className="gis-workspace" aria-label="GIS route management">
    <div className="gis-introduction"><span className="dash-eyebrow">ROUTE MANAGEMENT / GIS</span><h2>From official map to interactive route.</h2><p>Upload your PNG and let the system prepare the interactive route preview. Check the result, approve it, and publish. Technical GIS tools are optional.</p></div>
    <div className="gis-workflow-steps" aria-label="GIS workflow">{['Upload PNG', 'Automatic conversion', 'Check preview', 'Approve & publish'].map((step, index) => <span key={step}><b>{index + 1}</b>{step}</span>)}</div>
    {error && <p className="gis-feedback gis-feedback-error" role="alert">{error}{!routes.length && <button type="button" onClick={() => { setError(''); setLoading(true); setLibraryRetry((value) => value + 1) }}>Try again</button>}</p>}
    {message && <p className="gis-feedback" role="status">{message}</p>}
    <section className="gis-library" aria-label="Route GIS library">
      <div className="gis-section-heading"><div><h3>Route GIS library</h3><p>{visible.length} routes · existing route records</p></div><label>Catalog<select value={catalog} disabled={busy} onChange={(event) => setCatalog(event.target.value)}><option value="franchise">Franchise TRP</option><option value="special_permit">Special Permit</option></select></label></div>
      <div className="gis-library-filters"><label><Icon name="inspection" /><input aria-label="Search GIS routes" type="search" placeholder="Search route code or barangay" value={query} onChange={(event) => setQuery(event.target.value)} /></label><select aria-label="GIS status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All conversion statuses</option>{['not_converted', 'draft', 'processing', 'needs_review', 'approved', 'published', 'rejected', 'archived'].map((status) => <option key={status} value={status}>{gisStatusLabel(status)}</option>)}</select></div>
      <div className="gis-library-scroll"><table className="admin-table"><thead><tr><th>Route / zone</th><th>Route name</th><th>Original PNG</th><th>Conversion / approval</th><th>Administrator / modified</th><th>Action</th></tr></thead><tbody>{visible.map((route) => <tr key={`${route.catalog}-${route.code}`} className={selection?.catalog === route.catalog && selection?.code === route.code ? 'gis-row-selected' : undefined}><td><strong>{route.code}</strong><small>{({ B: 'Blue', G: 'Green', R: 'Red', Y: 'Yellow' })[route.zone]} zone</small></td><td>{route.name}</td><td>{route.has_png ? 'Available' : 'Not uploaded'}</td><td><span className={`gis-status gis-status-${route.status}`}>{gisStatusLabel(route.status)}</span>{route.published_revision_id && route.status !== 'published' && <small>Previous approved map remains live</small>}{route.approved_at && <small>Approved {date(route.approved_at)}</small>}</td><td>{route.assigned_to || 'Unassigned'}<small>{date(route.updated_at)}</small></td><td><button className="admin-link" type="button" disabled={busy} onClick={() => choose(route)}>{route.map_id ? 'Open map' : permissions.edit ? 'Add map' : 'View'}</button></td></tr>)}</tbody></table>{!visible.length && <p className="gis-empty" role="status">{loading ? 'Loading GIS library…' : 'No routes match these filters.'}</p>}</div>
    </section>

    {selection && <section className="gis-selected-route" aria-labelledby="gis-selected-title">
      <div className="gis-section-heading"><div><span className="dash-eyebrow">{selection.catalog === 'franchise' ? 'FRANCHISE TRP' : 'SPECIAL PERMIT'} · {selection.code}</span><h3 id="gis-selected-title">{selection.name}</h3></div><button className="admin-link" type="button" disabled={busy} onClick={() => choose(selection)}>Reload current revision</button></div>
      {permissions.edit && <form className="gis-upload" onSubmit={upload}><label>{details ? 'Upload a replacement PNG' : 'Upload the official route PNG'}<input name="image" aria-label="Official route PNG" type="file" accept="image/png,.png" required disabled={busy} /></label><p>PNG only · up to 12 MB / 32 megapixels. The original stays private. The system traces routes and prepares the preview automatically.</p><button className="dash-button dash-primary" type="submit" disabled={busy || details?.revision?.status === 'processing'}>{busy ? 'Please wait…' : 'Upload & build map'}</button></form>}
      {details?.revision && (advanced ? <><button className="admin-link gis-simple-return" type="button" onClick={() => setAdvanced(false)}>← Back to automatic preview</button><GisRouteEditor key={details.revision.id} revision={details.revision} permissions={permissions} busy={busy} onSave={(payload) => saveOrAct(payload)} onAction={(action, payload, notes) => saveOrAct(payload, action, notes)} /></> : <AutomaticGisReview key={`${details.revision.id}-${details.revision.status}`} revision={details.revision} permissions={permissions} busy={busy} onAdvanced={() => setAdvanced(true)} onAction={(action, payload, notes) => saveOrAct(payload, action, notes)} />)}
      {details && <details className="gis-history"><summary>Revision history &amp; audit log ({details.versions.length} versions)</summary><div className="gis-history-grid"><div><h4>Geometry revisions</h4>{details.versions.map((version) => <p key={version.id}><button type="button" className="admin-link" disabled={busy} onClick={() => viewVersion(version.id)}>Revision #{version.id}</button> · {gisStatusLabel(version.status)}{details.map.published_revision_id === version.id ? ' · Live public map' : ''}<small>{version.author || 'Administrator'} · {date(version.created_at)}</small></p>)}</div><ol>{details.events.map((event) => <li key={event.id}><strong>{event.action.replaceAll('_', ' ')} · #{event.revision_id}</strong><p>{event.notes}</p><small>{event.actor} · {date(event.at)}</small></li>)}</ol></div>{historical && <div><h4>Read-only revision #{historical.id} · {gisStatusLabel(historical.status)}</h4><Suspense fallback={<p>Loading map…</p>}>{historical.visualization ? <ImageRouteMap visualization={historical.visualization} draft={historical.status !== 'published'} /> : <InteractiveRouteMap geometry={historical.geometry || { type: 'FeatureCollection', features: [] }} fitKey={historical.id} draft={historical.status !== 'published'} />}</Suspense></div>}</details>}
    </section>}
  </section>
}
