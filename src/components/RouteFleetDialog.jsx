import { useEffect, useRef, useState } from 'react'
import OperationalUnitRequests from './OperationalUnitRequests.jsx'
import { api, useAuth } from '../lib/auth'
import { routeFleetCapacity } from '../lib/routeFleetCapacity.js'

const emptyUnit = { plate: '', body: '', mv: '' }
const labels = { plate: 'Plate number', body: 'Body number', mv: 'MV file', authorized_units: 'Authorized units', approved_operational_units: 'Approved operational-unit limit' }

export function AuthorizedUnitsEditor(props) {
  return <RouteAllocationEditor {...props} />
}

export function OperationalUnitsEditor(props) {
  return <RouteAllocationEditor {...props} operational />
}

function RouteAllocationEditor({ route, onSaved, onFeedback, operational = false }) {
  const currentValue = operational ? route.approvedOperationalUnits : route.authorizedUnits
  const label = operational ? 'Approved operational-unit limit' : 'Authorized units'
  const field = operational ? 'approved_operational_units' : 'authorized_units'
  const endpoint = operational ? 'operational-unit-limit' : 'authorized-units'
  const resultKey = operational ? 'approvedOperationalUnits' : 'authorizedUnits'
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(String(currentValue ?? ''))
  const [saving, setSaving] = useState(false)
  async function save(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await api(`/admin/transport-routes/${encodeURIComponent(route.code)}/${endpoint}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [field]: Number(value) }) })
      onSaved(result); setEditing(false); onFeedback(`${route.code}: ${label.toLowerCase()} updated to ${result[resultKey]}.`)
    } catch (error) { onFeedback(error.message) } finally { setSaving(false) }
  }
  if (!editing) return <span className="admin-route-allocation">{currentValue ?? 'Not available'} <button type="button" className="admin-link" aria-label={`Edit ${label.toLowerCase()} for ${route.code}`} onClick={() => { setValue(String(currentValue ?? '')); setEditing(true) }}>Edit</button></span>
  return <form className="admin-route-allocation" onSubmit={save}><input type="number" min="0" max="4294967295" step="1" required aria-label={`${label} for ${route.code}`} value={value} onChange={(event) => setValue(event.target.value)} disabled={saving} autoFocus /><button type="submit" className="admin-link" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button type="button" className="admin-link" disabled={saving} onClick={() => setEditing(false)}>Cancel</button></form>
}

export default function RouteFleetDialog({ route, onClose, onCountChanged }) {
  const user = useAuth()
  const isAdministrator = (user.access_role || user.role) === 'admin'
  const [reason, setReason] = useState('')
  const [requestRevision, setRequestRevision] = useState(0)
  const dialog = useRef(null)
  const [units, setUnits] = useState([])
  const [approvedLimit, setApprovedLimit] = useState(route.approvedOperationalUnits)
  const capacity = routeFleetCapacity(units.length, approvedLimit)
  const [events, setEvents] = useState([])
  const [editCount, setEditCount] = useState(0)
  const [form, setForm] = useState(emptyUnit)
  const [editingId, setEditingId] = useState(null)
  const [removingId, setRemovingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const path = `/admin/transport-routes/${encodeURIComponent(route.code)}/units`
  function applyResult(result) { setUnits(result.units); setApprovedLimit(result.approvedOperationalUnits); setEvents(result.events); setEditCount(result.edit_count) }
  useEffect(() => {
    dialog.current.showModal()
    let active = true
    api(path).then((result) => { if (active) { applyResult(result); onCountChanged(route.code, result.units.length, result.approvedOperationalUnits) } }).catch((error) => { if (active) setLoadError(error.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [path, onCountChanged, route.code])
  async function save(event) {
    event.preventDefault()
    if (!editingId && !capacity.canAdd) {
      setNotice(capacity.known ? 'The approved operational-unit limit has been reached. Ask Admin to increase it before adding another unit.' : 'The approved limit is unavailable. Reopen this window to reload it.')
      return
    }
    setSaving(true); setNotice('')
    if (!isAdministrator && editingId) {
      try {
        const result = await api(`${path}/${editingId}/requests`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, action: 'edit', reason }) })
        setNotice(result.message); setEditingId(null); setForm(emptyUnit); setReason(''); setRequestRevision((value) => value + 1)
      } catch (error) { setNotice(error.message) } finally { setSaving(false) }
      return
    }
    try {
      const result = await api(editingId ? `${path}/${editingId}` : path, { method: editingId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const count = editingId ? units.length : units.length + 1
      setUnits((current) => editingId ? current.map((unit) => unit.id === editingId ? result.unit : unit) : [...current, result.unit])
      onCountChanged(route.code, count)
      setForm(emptyUnit); setEditingId(null); setNotice('Unit saved. The route count and audit trail have been updated.')
      try { const updated = await api(path); applyResult(updated); onCountChanged(route.code, updated.units.length, updated.approvedOperationalUnits) } catch { setNotice('Unit saved. Reopen this window to reload the audit trail.') }
    } catch (error) {
      setNotice(error.message)
      try { const updated = await api(path); applyResult(updated); onCountChanged(route.code, updated.units.length, updated.approvedOperationalUnits) } catch { /* Keep the save error visible if refresh is unavailable. */ }
    } finally { setSaving(false) }
  }
  async function remove(id) {
    if (!isAdministrator && !reason.trim()) { setNotice('Enter a reason for the removal request.'); return }
    setSaving(true); setNotice('')
    if (!isAdministrator) {
      try {
        const result = await api(`${path}/${id}/requests`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'remove', reason }) })
        setNotice(result.message); setRemovingId(null); setReason(''); setRequestRevision((value) => value + 1)
      } catch (error) { setNotice(error.message) } finally { setSaving(false) }
      return
    }
    try {
      await api(`${path}/${id}`, { method: 'DELETE' })
      setUnits((current) => current.filter((unit) => unit.id !== id)); onCountChanged(route.code, units.length - 1)
      if (editingId === id) { setEditingId(null); setForm(emptyUnit) }
      setRemovingId(null); setNotice('Unit removed. Its audit history is retained.')
      try { const updated = await api(path); applyResult(updated); onCountChanged(route.code, updated.units.length, updated.approvedOperationalUnits) } catch { setNotice('Unit removed. Reopen this window to reload the audit trail.') }
    } catch (error) { setNotice(error.message) } finally { setSaving(false) }
  }
  const percentage = approvedLimit > 0 ? `${Math.round(units.length / approvedLimit * 100)}%` : 'No encoding slots'
  return <dialog ref={dialog} className="admin-fleet-dialog" onCancel={(event) => { if (saving) event.preventDefault() }} onClose={onClose} aria-labelledby="fleet-title">
    <div className="admin-fleet-heading"><div><h2 id="fleet-title">{route.code} · Existing operational units</h2><p>{route.name}</p></div><button type="button" className="admin-link" disabled={saving} onClick={() => dialog.current.close()}>Close</button></div>
    {loading ? <p role="status">Loading fleet…</p> : loadError ? <p role="alert">{loadError}</p> : <>
      <p className={capacity.over ? 'admin-fleet-over' : ''}><strong>{units.length}/{approvedLimit ?? '—'} · {percentage}</strong> — encoded / approved operational units</p>
      <p>Only Admin can change the approved operational-unit limit. Pending application units are tracked separately.</p>
      <p role="status" className={capacity.reached ? 'admin-feedback' : ''}>{!capacity.known ? 'Approved limit unavailable. Reopen this window to reload before encoding.' : capacity.reached ? `Approved limit reached. ${capacity.over ? 'Existing records are retained. ' : ''}Ask Admin to increase the limit before encoding another unit.` : `${capacity.remaining} ${capacity.remaining === 1 ? 'slot' : 'slots'} remaining for this route.`}</p>
      {!isAdministrator && route.status !== 'active' && !editingId && <p>Evaluators may add operational units to active routes only.</p>}
      {(isAdministrator || route.status === 'active' || editingId) && <form className="admin-fleet-form" onSubmit={save}><h3>{editingId ? 'Edit existing unit' : 'Encode existing unit'}</h3><div>{['plate', 'body', 'mv'].map((field) => <label key={field} htmlFor={`fleet-${field}`}>{labels[field]}<input id={`fleet-${field}`} required maxLength={100} value={form[field]} disabled={saving || (!editingId && !capacity.canAdd)} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} /></label>)}</div>{!isAdministrator && editingId && <label>Reason for edit request<textarea required maxLength={2000} value={reason} disabled={saving} onChange={(event) => setReason(event.target.value)} /></label>}<button type="submit" className="dash-button dash-primary" disabled={saving || (!editingId && !capacity.canAdd)}>{saving ? 'Saving…' : editingId ? isAdministrator ? 'Save changes' : 'Request edit approval' : capacity.reached ? 'Approved limit reached' : 'Add existing unit'}</button>{editingId && <button type="button" className="admin-link" disabled={saving} onClick={() => { setEditingId(null); setForm(emptyUnit) }}>Cancel edit</button>}</form>}
      {notice && <p role="status" className="admin-feedback">{notice}</p>}
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Plate number</th><th>Body number</th><th>MV file</th><th>Actions</th></tr></thead><tbody>{units.map((unit) => <tr key={unit.id}><td>{unit.plate}</td><td>{unit.body}</td><td>{unit.mv}</td><td>{removingId === unit.id ? <><span>{isAdministrator ? 'Remove this unit?' : 'Request removal approval?'}</span>{!isAdministrator && <label>Reason<textarea maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>}<button type="button" className="admin-link" disabled={saving} onClick={() => remove(unit.id)}>{isAdministrator ? 'Confirm removal' : 'Submit removal request'}</button> <button type="button" className="admin-link" disabled={saving} onClick={() => setRemovingId(null)}>Cancel</button></> : <><button type="button" className="admin-link" disabled={saving} onClick={() => { setRemovingId(null); setReason(''); setEditingId(unit.id); setForm({ plate: unit.plate, body: unit.body, mv: unit.mv }); setNotice('') }}>{isAdministrator ? 'Edit' : 'Request edit'}</button> <button type="button" className="admin-link" disabled={saving} onClick={() => { setEditingId(null); setReason(''); setRemovingId(unit.id) }}>{isAdministrator ? 'Remove' : 'Request removal'}</button></>}</td></tr>)}</tbody></table></div>{!units.length && <p>No existing operational units encoded yet.</p>}
      <OperationalUnitRequests routeCode={route.code} revision={requestRevision} onApplied={() => { api(path).then((result) => { applyResult(result); onCountChanged(route.code, result.units.length, result.approvedOperationalUnits) }).catch((error) => setNotice(error.message)) }} />
      <h3>Route audit trail · {editCount} fleet {editCount === 1 ? 'edit' : 'edits'}</h3><p>{events.length} recorded changes, including additions, removals, and approved limit or authorized allocation updates. Times are shown in Manila time.</p>
      <ol className="admin-fleet-history">{events.map((entry) => <li key={entry.id}><strong>{({ added: 'Unit added', updated: 'Unit edited', removed: 'Unit removed', allocation_updated: 'Authorized allocation updated', operational_limit_updated: 'Operational-unit limit updated' })[entry.action]}</strong><small>{entry.actor} · {new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.at))}</small><dl>{Object.entries(labels).filter(([field]) => entry.before?.[field] !== entry.after?.[field]).map(([field, label]) => <div key={field}><dt>{label}</dt><dd>{entry.before?.[field] ?? '—'} → {entry.after?.[field] ?? '—'}</dd></div>)}</dl></li>)}</ol>{!events.length && <p>No changes recorded yet.</p>}
    </>}
  </dialog>
}
