import { useEffect, useState } from 'react'
import { api, useAuth } from '../lib/auth'

export default function OperationalUnitRequests({ routeCode = '', revision = 0, onApplied }) {
  const user = useAuth()
  const isAdministrator = (user.access_role || user.role) === 'admin'
  const [status, setStatus] = useState(routeCode ? '' : 'pending')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [notes, setNotes] = useState({})
  const [saving, setSaving] = useState(null)
  useEffect(() => {
    let active = true
    api(`/admin/unit-change-requests?${new URLSearchParams({ route_code: routeCode, status, page })}`)
      .then((data) => { if (active) { setResult(data.requests); setError('') } })
      .catch((failure) => { if (active) setError(failure.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [routeCode, status, page, revision, refresh])
  async function review(change, decision) {
    setSaving(change.id); setError('')
    try {
      await api(`/admin/unit-change-requests/${change.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: decision, review_notes: notes[change.id] || null }) })
      setRefresh((value) => value + 1)
      if (decision === 'approved') onApplied?.()
    } catch (failure) { setError(failure.message) } finally { setSaving(null) }
  }
  return <section className="unit-change-requests" aria-label="Operational unit change requests">
    <h3>{isAdministrator ? 'Operational unit change requests' : 'My operational unit change requests'}</h3>
    <p>Edits and removals take effect only after administrator approval.</p>
    <label>Request status <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setLoading(true) }}><option value="">All requests</option>{['pending', 'approved', 'rejected'].map((value) => <option key={value}>{value}</option>)}</select></label>
    {error && <p role="alert">{error} <button type="button" onClick={() => setRefresh((value) => value + 1)}>Retry</button></p>}
    {loading ? <p role="status">Loading requests…</p> : !result?.data.length ? <p>No matching change requests.</p> : result.data.map((change) => <article className="admin-decision" key={change.id}>
      <h3>{change.route_code} · {change.action === 'edit' ? 'Edit unit' : 'Remove unit'} · {change.status}</h3><p>Requested by {change.requester}: {change.reason}</p>
      <dl>{['plate', 'body', 'mv'].map((field) => <div key={field}><dt>{({ plate: 'Plate', body: 'Body', mv: 'MV file' })[field]}</dt><dd>{change.before[field]} → {change.after?.[field] || 'Remove unit'}</dd></div>)}</dl>
      {change.reviewer && <p>Reviewed by {change.reviewer}{change.review_notes ? `: ${change.review_notes}` : ''}</p>}
      {isAdministrator && change.status === 'pending' && <><label>Review notes (required to reject)<textarea maxLength={2000} value={notes[change.id] || ''} onChange={(event) => setNotes({ ...notes, [change.id]: event.target.value })} disabled={Boolean(saving)} /></label><div className="user-role-actions"><button type="button" className="dash-button dash-primary" disabled={Boolean(saving)} onClick={() => review(change, 'approved')}>{saving === change.id ? 'Saving…' : 'Approve and apply'}</button><button type="button" className="dash-button" disabled={Boolean(saving) || !notes[change.id]?.trim()} onClick={() => review(change, 'rejected')}>Reject request</button></div></>}
    </article>)}
    {result && result.last_page > 1 && <div className="user-role-actions"><button type="button" disabled={loading || page === 1} onClick={() => { setPage(page - 1); setLoading(true) }}>Previous</button><span>Page {result.current_page} of {result.last_page}</span><button type="button" disabled={loading || page >= result.last_page} onClick={() => { setPage(page + 1); setLoading(true) }}>Next</button></div>}
  </section>
}
