import { useEffect, useRef, useState } from 'react'
import OperationalUnitRequests from './OperationalUnitRequests.jsx'
import { api, useAuth } from '../lib/auth'

const emptyUnit = { plate: '', body: '', mv: '' }
const labels = { plate: 'Plate number', body: 'Body number', mv: 'MV file', authorized_units: 'Authorized units' }

export function AuthorizedUnitsEditor({ route, onSaved, onFeedback }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(String(route.authorizedUnits))
  const [saving, setSaving] = useState(false)
  async function save(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await api(`/admin/transport-routes/${encodeURIComponent(route.code)}/authorized-units`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ authorized_units: Number(value) }) })
      onSaved(result); setEditing(false); onFeedback(`${route.code}: authorized units updated to ${result.authorizedUnits}.`)
    } catch (error) { onFeedback(error.message) } finally { setSaving(false) }
  }
  if (!editing) return <span className="admin-route-allocation">{route.authorizedUnits} <button type="button" className="admin-link" aria-label={`Edit authorized units for ${route.code}`} onClick={() => { setValue(String(route.authorizedUnits)); setEditing(true) }}>Edit</button></span>
  return <form className="admin-route-allocation" onSubmit={save}><input type="number" min="0" max="4294967295" step="1" required aria-label={`Authorized units for ${route.code}`} value={value} onChange={(event) => setValue(event.target.value)} disabled={saving} autoFocus /><button type="submit" className="admin-link" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button type="button" className="admin-link" disabled={saving} onClick={() => setEditing(false)}>Cancel</button></form>
}

export default function RouteFleetDialog({ route, onClose, onCountChanged }) {
  const user = useAuth()
  const isAdministrator = (user.access_role || user.role) === 'admin'
  const [reason, setReason] = useState('')
  const [requestRevision, setRequestRevision] = useState(0)
  const dialog = useRef(null)
  const [units, setUnits] = useState([])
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
  function applyResult(result) { setUnits(result.units); setEvents(result.events); setEditCount(result.edit_count) }
  useEffect(() => {
    dialog.current.showModal()
    let active = true
    api(path).then((result) => { if (active) { applyResult(result); onCountChanged(route.code, result.units.length) } }).catch((error) => { if (active) setLoadError(error.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [path, onCountChanged, route.code])
  async function save(event) {
    event.preventDefault(); setSaving(true); setNotice('')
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
      try { const updated = await api(path); applyResult(updated); onCountChanged(route.code, updated.units.length) } catch { setNotice('Unit saved. Reopen this window to reload the audit trail.') }
    } catch (error) { setNotice(error.message) } finally { setSaving(false) }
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
      try { const updated = await api(path); applyResult(updated); onCountChanged(route.code, updated.units.length) } catch { setNotice('Unit removed. Reopen this window to reload the audit trail.') }
    } catch (error) { setNotice(error.message) } finally { setSaving(false) }
  }
  const percentage = route.authorizedUnits > 0 ? `${Math.round(units.length / route.authorizedUnits * 100)}%` : 'No authorized allocation'
  return <dialog ref={dialog} className="admin-fleet-dialog" onCancel={(event) => { if (saving) event.preventDefault() }} onClose={onClose} aria-labelledby="fleet-title">
    <div className="admin-fleet-heading"><div><h2 id="fleet-title">{route.code} · Existing operational units</h2><p>{route.name}</p></div><button type="button" className="admin-link" disabled={saving} onClick={() => dialog.current.close()}>Close</button></div>
    {loading ? <p role="status">Loading fleet…</p> : loadError ? <p role="alert">{loadError}</p> : <>
      <p className={units.length > route.authorizedUnits ? 'admin-fleet-over' : ''}><strong>{units.length}/{route.authorizedUnits} · {percentage}</strong> — existing operational / authorized units</p>
      <p>Record units already operating on this route. Existing fleets may exceed the authorized allocation. Pending application units are tracked separately.</p>
      {!isAdministrator && route.status !== 'active' && !editingId && <p>Evaluators may add operational units to active routes only.</p>}
      {(isAdministrator || route.status === 'active' || editingId) && <form className="admin-fleet-form" onSubmit={save}><h3>{editingId ? 'Edit existing unit' : 'Encode existing unit'}</h3><div>{['plate', 'body', 'mv'].map((field) => <label key={field} htmlFor={`fleet-${field}`}>{labels[field]}<input id={`fleet-${field}`} required maxLength={100} value={form[field]} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} /></label>)}</div>{!isAdministrator && editingId && <label>Reason for edit request<textarea required maxLength={2000} value={reason} disabled={saving} onChange={(event) => setReason(event.target.value)} /></label>}<button type="submit" className="dash-button dash-primary" disabled={saving}>{saving ? 'Saving…' : editingId ? isAdministrator ? 'Save changes' : 'Request edit approval' : 'Add existing unit'}</button>{editingId && <button type="button" className="admin-link" disabled={saving} onClick={() => { setEditingId(null); setForm(emptyUnit) }}>Cancel edit</button>}</form>}
      {notice && <p role="status" className="admin-feedback">{notice}</p>}
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Plate number</th><th>Body number</th><th>MV file</th><th>Actions</th></tr></thead><tbody>{units.map((unit) => <tr key={unit.id}><td>{unit.plate}</td><td>{unit.body}</td><td>{unit.mv}</td><td>{removingId === unit.id ? <><span>{isAdministrator ? 'Remove this unit?' : 'Request removal approval?'}</span>{!isAdministrator && <label>Reason<textarea maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>}<button type="button" className="admin-link" disabled={saving} onClick={() => remove(unit.id)}>{isAdministrator ? 'Confirm removal' : 'Submit removal request'}</button> <button type="button" className="admin-link" disabled={saving} onClick={() => setRemovingId(null)}>Cancel</button></> : <><button type="button" className="admin-link" disabled={saving} onClick={() => { setRemovingId(null); setReason(''); setEditingId(unit.id); setForm({ plate: unit.plate, body: unit.body, mv: unit.mv }); setNotice('') }}>{isAdministrator ? 'Edit' : 'Request edit'}</button> <button type="button" className="admin-link" disabled={saving} onClick={() => { setEditingId(null); setReason(''); setRemovingId(unit.id) }}>{isAdministrator ? 'Remove' : 'Request removal'}</button></>}</td></tr>)}</tbody></table></div>{!units.length && <p>No existing operational units encoded yet.</p>}
      <OperationalUnitRequests routeCode={route.code} revision={requestRevision} onApplied={() => { api(path).then((result) => { applyResult(result); onCountChanged(route.code, result.units.length) }).catch((error) => setNotice(error.message)) }} />
      <h3>Route audit trail · {editCount} fleet {editCount === 1 ? 'edit' : 'edits'}</h3><p>{events.length} recorded changes, including additions, removals, and authorized allocation updates. Times are shown in Manila time.</p>
      <ol className="admin-fleet-history">{events.map((entry) => <li key={entry.id}><strong>{({ added: 'Unit added', updated: 'Unit edited', removed: 'Unit removed', allocation_updated: 'Authorized allocation updated' })[entry.action]}</strong><small>{entry.actor} · {new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.at))}</small><dl>{Object.entries(labels).filter(([field]) => entry.before?.[field] !== entry.after?.[field]).map(([field, label]) => <div key={field}><dt>{label}</dt><dd>{entry.before?.[field] ?? '—'} → {entry.after?.[field] ?? '—'}</dd></div>)}</dl></li>)}</ol>{!events.length && <p>No changes recorded yet.</p>}
    </>}
  </dialog>
}
