import { useState } from 'react'
import { api, useAuth } from '../lib/auth'
import './DocumentCompliance.css'



const auditDate = (value) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

export function DocumentAuditTrail({ document: doc, onPreview }) {
  const trail = doc.audit_trail || []
  if (!trail.length) return null
  const resubmissions = trail.filter((entry) => entry.action === 'resubmitted').length
  let round = 0
  return <div className="document-audit">
    <div className="document-audit-summary"><span>Submitted <time dateTime={trail[0].at}>{auditDate(trail[0].at)}</time></span><span className={resubmissions ? 'document-resubmitted-badge' : 'document-initial-badge'}>{resubmissions ? `${resubmissions} ${resubmissions === 1 ? 'resubmission' : 'resubmissions'}` : 'Initial submission'}</span></div>
    <details open={resubmissions > 0}>
      <summary>Submission &amp; resubmission trail ({trail.length})</summary>
      <p className="document-audit-timezone">All times shown in Philippine time.</p>
      <ol>{trail.map((entry) => {
        const title = entry.action === 'resubmitted' ? `Resubmission #${++round} · ${entry.replacement ? 'Replacement file' : 'Explanation'}` : { submitted: 'Initial submission', nc: 'Correction requested (NC)', reviewed: 'Document reviewed', approved: 'Document approved', pending: 'Review reopened' }[entry.action] || entry.action
        return <li key={entry.id} className={`document-audit-${entry.action}`}>
          <div className="document-audit-heading"><strong>{title}</strong><time dateTime={entry.at}>{auditDate(entry.at)}</time></div>
          <small>{entry.actor} · Version {entry.version}</small>
          {entry.filename && <p className="document-audit-filename">{entry.filename}</p>}
          {entry.notice && <p><b>{entry.action === 'nc' ? 'Correction notice' : 'Correction addressed'}:</b> {entry.notice}</p>}
          {entry.explanation && <p><b>Cooperative response:</b> {entry.explanation}</p>}
          {entry.url && <button type="button" className="document-audit-preview" onClick={() => onPreview({ ...doc, url: entry.url, filename: entry.filename, label: `${doc.label} · Version ${entry.version}` })}>View version {entry.version}</button>}
        </li>
      })}</ol>
    </details>
  </div>
}

export function AdminDocumentReview({ document: doc, disabled, onSave, onPreview }) {
  const user = useAuth()
  const isEvaluator = (user.access_role || user.role) === 'evaluator'
  const [status, setStatus] = useState(isEvaluator ? (doc.review_status === 'nc' ? 'nc' : 'reviewed') : doc.review_status || 'pending')
  const reviewStatus = isEvaluator && !['reviewed', 'nc'].includes(status) ? 'reviewed' : status
  const [notice, setNotice] = useState(doc.notice || '')
  return <><DocumentAuditTrail document={doc} onPreview={onPreview} /><form className="document-compliance-form" onSubmit={(event) => { event.preventDefault(); onSave(doc, { status: reviewStatus, notice: reviewStatus === 'nc' ? notice.trim() : null }) }}>
    {doc.notice && <p className="document-nc-notice"><strong>Notice to cooperative</strong>{doc.notice}</p>}
    {doc.responded_at && <p className="document-client-reply"><strong>Cooperative response · {new Date(doc.responded_at).toLocaleString('en-PH')}</strong>{doc.client_response || 'A replacement document was uploaded.'}</p>}
    <div className="document-review-controls"><label>Review decision<select value={reviewStatus} onChange={(event) => setStatus(event.target.value)} disabled={disabled}>{!isEvaluator && <option value="pending">Pending review</option>}{!isEvaluator && doc.review_status === 'resubmitted' && <option value="resubmitted" disabled>Response submitted</option>}<option value="reviewed">Reviewed</option>{!isEvaluator && <option value="approved">Approved</option>}<option value="nc">NC — Needs correction</option></select></label>
    <button type="submit" className="admin-button admin-button-primary" disabled={disabled || reviewStatus === 'resubmitted' || (reviewStatus === 'nc' && !notice.trim())}>{reviewStatus === 'nc' ? 'Send NC notice' : 'Save review'}</button></div>
    {reviewStatus === 'nc' && <label>Notice / required correction<textarea required maxLength={5000} value={notice} onChange={(event) => setNotice(event.target.value)} placeholder="Explain what is unclear, incomplete, or non-compliant and what the cooperative must provide." disabled={disabled} /></label>}
  </form></>
}

export function ClientDocumentResponse({ document: doc, onSaved }) {
  const [file, setFile] = useState(null)
  const [explanation, setExplanation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      let upload
      if (file) {
        if (file.size > 5 * 1024 * 1024 || !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) throw new Error('Choose a PDF, JPG, or PNG up to 5 MB.')
        const result = await api(`/franchise/uploads?key=${encodeURIComponent(doc.document_key)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Document-Name': encodeURIComponent(file.name) }, body: file })
        upload = result.document.id
      }
      await api(`/franchise/documents/${doc.id}/respond`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ upload, explanation: explanation.trim() || null }) })
      onSaved()
    } catch (exception) { setError(exception.message) } finally { setBusy(false) }
  }
  return <div className="document-compliance-response">
    {doc.notice && <p className="document-nc-notice"><strong>Administrator’s notice</strong>{doc.notice}</p>}
    {doc.review_status === 'resubmitted' && <p className="document-client-reply"><strong>Your response is awaiting review</strong>{doc.client_response || 'Your replacement document has been submitted.'}</p>}
    {doc.review_status === 'nc' && <form className="document-compliance-form" onSubmit={submit}><p>Upload a corrected document, provide an explanation, or both.</p><label>Replacement document <small>PDF, JPG, PNG · Up to 5 MB</small><input type="file" accept="application/pdf,image/jpeg,image/png" disabled={busy} onChange={(event) => setFile(event.target.files[0] || null)} /></label><label>Your explanation<textarea value={explanation} maxLength={5000} disabled={busy} onChange={(event) => setExplanation(event.target.value)} placeholder="Explain your response to the notice…" /></label>{error && <p role="alert" className="document-nc-notice">{error}</p>}<button className="dash-button dash-primary" disabled={busy || (!file && !explanation.trim())}>{busy ? 'Submitting…' : 'Submit response'}</button></form>}
  </div>
}
