import { useState } from 'react'
import { api } from '../lib/auth'
import { accountFieldLabel, accountDocumentLabel, accountChangeStatus, accountDate } from '../lib/cooperativeAccount.js'
import DocumentPreview from './DocumentPreview.jsx'
import './CooperativeAccount.css'

export function AccountChangeSummary({ change }) {
  const [preview, setPreview] = useState(null)
  return <section className="account-change-summary" aria-label="Proposed account changes">
    <h3>{accountChangeStatus(change.status)}</h3>
    <p>Submitted by {change.submitted_by_name} · {accountDate(change.submitted_at)}</p>
    <p><strong>Reason for changes:</strong> {change.reason}</p>
    {!!Object.keys(change.changes).length && <div className="account-change-table-scroll"><table className="account-change-table"><caption>Account details in this request</caption><thead><tr><th scope="col">Detail</th><th scope="col">Before request</th><th scope="col">Proposed</th></tr></thead><tbody>{Object.entries(change.changes).map(([field, values]) => <tr key={field}><th scope="row">{accountFieldLabel(field)}</th><td>{values.before || 'Not provided'}</td><td>{values.after || 'Not provided'}</td></tr>)}</tbody></table></div>}
    {change.documents.length > 0 && <><h4>Replacement documents</h4><ul className="account-change-documents">{change.documents.map((doc) => <li key={doc.key}><span><strong>{accountDocumentLabel(doc.key)}</strong><small>{doc.filename}</small></span><button type="button" className="dash-button dash-outline" onClick={() => setPreview({ ...doc, label: accountDocumentLabel(doc.key) })}>Preview<span className="admin-sr"> {accountDocumentLabel(doc.key)}</span></button></li>)}</ul></>}
    {change.reviewed_at && <p><strong>{change.reviewed_by_name} · {accountDate(change.reviewed_at)}</strong><br />{change.review_reason}</p>}
    {preview && <DocumentPreview document={preview} onClose={() => setPreview(null)} />}
  </section>
}

export default function CooperativeAccountChange({ account, onSaved }) {
  const change = account.accountChange
  const [decision, setDecision] = useState(account.status === 'Approved' ? 'approved' : 'rejected')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  async function review(event) {
    event.preventDefault()
    if (saving || !reason.trim()) return
    setSaving(true); setError(''); setMessage('')
    try {
      const result = await api(`/admin/accounts/${account.apiId}/change-request`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request_id: change.id, decision, reason: reason.trim() }) })
      onSaved(result.user); setMessage(result.message); setReason('')
    } catch (failure) { setError(failure.message) } finally { setSaving(false) }
  }
  if (!change) return null
  return <section className="account-change-review">
    <AccountChangeSummary change={change} />
    {change.status === 'pending' && <form onSubmit={review}>
      <p>The cooperative’s current details and documents stay active until you approve this request. Review each proposed detail and replacement document above.</p>
      <fieldset disabled={saving} className="account-change-controls">
        <legend>Administrator decision</legend>
        <label htmlFor="account-change-decision">Decision<select id="account-change-decision" value={decision} onChange={(event) => setDecision(event.target.value)}><option value="approved" disabled={account.status !== 'Approved'}>Approve and apply changes</option><option value="rejected">Reject changes</option></select></label>
        {account.status !== 'Approved' && <p>The cooperative account must be approved before its changes can be approved. You can reject this request.</p>}
        <label htmlFor="account-change-reason">Decision reason (required)<textarea id="account-change-reason" required maxLength={5000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        <button type="submit" className="dash-button dash-primary" disabled={!reason.trim() || (decision === 'approved' && account.status !== 'Approved')}>{saving ? 'Saving decision…' : decision === 'approved' ? 'Approve and apply changes' : 'Reject changes'}</button>
      </fieldset>
    </form>}
    {error && <p role="alert" className="account-change-error">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
