import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/auth'
import { complaintStatuses } from '../lib/complaints.js'
import { createUuid } from '../lib/uuid.js'
import ComplaintResolutionDocuments from './ComplaintResolutionDocuments.jsx'
import ComplaintIdentityReview from './ComplaintIdentityReview.jsx'
import ComplaintTimeline from './ComplaintTimeline.jsx'
import ComplaintDetails from './ComplaintDetails.jsx'
import '../pages/ESumbong.css'

function ComplaintReview({ complaint, onSaved, apiBase }) {
  const [status, setStatus] = useState(complaint.status)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [report, setReport] = useState(null)
  const [attachments, setAttachments] = useState([])
  const uploadKey = useRef(createUuid())
  const uploadFields = useRef(null)
  const hasReport = complaint.resolution_documents?.some((file) => file.kind === 'report')
  async function save(event) {
    event.preventDefault()
    if (saving) return
    if (status === 'done') {
      if (!report && !hasReport) { setMessage('Upload the Formal Investigation Report/Resolution before marking this complaint Resolved.'); return }
      const files = [report, ...attachments].filter(Boolean)
      if (attachments.length > 5 || files.some((file) => !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024)) { setMessage('Choose PDF, JPG or PNG files up to 5 MB each, with at most 5 attachments.'); return }
      if (files.reduce((total, file) => total + file.size, 0) > 15 * 1024 * 1024) { setMessage('Keep the report and attachments within 15 MB combined.'); return }
    }
    setSaving(true); setMessage('')
    try {
      let options = { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }
      if (status === 'done' && (report || attachments.length)) {
        const body = new FormData()
        body.append('_method', 'PATCH'); body.append('status', status); body.append('upload_key', uploadKey.current)
        if (report) body.append('resolution_report', report)
        attachments.forEach((file) => body.append('attachments[]', file))
        options = { method: 'POST', body }
      }
      const result = await api(`${apiBase}/${complaint.reference}`, options)
      onSaved(result.complaint); setReport(null); setAttachments([]); uploadKey.current = createUuid()
      uploadFields.current?.querySelectorAll('input[type="file"]').forEach((input) => { input.value = '' })
      setMessage((status === 'done' ? 'Complaint resolved. Resolution documents are available in reference tracking.' : 'Processing stage saved.') + (result.complaint.status !== complaint.status ? ' An email update has been queued for the complainant.' : ''))
    } catch (exception) { setMessage(exception.message) } finally { setSaving(false) }
  }
  return <details className="sumbong-card sumbong-record"><summary><span><strong>{complaint.reference}</strong><small>{complaint.first_name} {complaint.last_name} · {complaint.incident_date} · {complaint.incident_location}</small></span><span className="sumbong-status">{complaintStatuses[complaint.status]}</span></summary><ComplaintDetails complaint={complaint} /><ComplaintIdentityReview complaint={complaint} apiBase={apiBase} onSaved={onSaved} /><ComplaintTimeline complaint={complaint} /><ComplaintResolutionDocuments documents={complaint.resolution_documents} resolved={complaint.status === 'done'} /><p className="sumbong-hint">Privacy acknowledgement: {complaint.consent_version} · {new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(complaint.consented_at.replace(' ', 'T') + (/[Z+]/.test(complaint.consented_at) ? '' : 'Z')))} (Philippine time)</p><form onSubmit={save}><label className="sumbong-field">Current processing stage<select value={status} disabled={saving} onChange={(event) => setStatus(event.target.value)}>{Object.entries(complaintStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><p className="sumbong-hint">Select the stage PACD is currently working on. The complainant will see this stage and when it changed. Each stage change also queues an email with a tracking link; saving the same stage again does not send another notification.</p>{status === 'done' && <div className="sumbong-resolution-upload" ref={uploadFields}><h3>Formal Investigation Report/Resolution</h3><p className="sumbong-hint">The report is required to resolve a complaint. Uploaded documents will be available to the complainant through reference tracking. PDF, JPG or PNG · 5 MB per file · 15 MB combined.</p><label className="sumbong-field">{hasReport ? 'Upload an additional report (optional)' : 'Upload report / resolution *'}<input type="file" accept="application/pdf,image/jpeg,image/png" required={!hasReport && !report} disabled={saving} onChange={(event) => { setReport(event.target.files[0] || null); setMessage('') }} /></label>{report && <p className="sumbong-hint">Selected report: {report.name}</p>}<label className="sumbong-field">Supporting attachments (optional, up to 5)<input type="file" accept="application/pdf,image/jpeg,image/png" multiple disabled={saving} onChange={(event) => { setAttachments([...event.target.files]); setMessage('') }} /></label>{attachments.length > 0 && <ul className="sumbong-files">{attachments.map((file, index) => <li key={index}>{file.name}</li>)}</ul>}</div>}<div className="sumbong-actions"><button className="dash-button dash-primary" disabled={saving}>{saving ? 'Saving…' : 'Update processing stage'}</button></div>{message && <p role="status">{message}</p>}</form></details>
}

export default function ComplaintManagement({ apiBase = '/admin/complaints', showWorkload = false }) {
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState(showWorkload ? 'open' : 'all')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    api(apiBase).then((result) => { if (active) setComplaints(result.complaints) }).catch((exception) => { if (active) setError(exception.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [retry, apiBase])
  const matching = complaints.filter((item) => (status === 'all' || (status === 'open' ? item.status !== 'done' : item.status === status)) && `${item.reference} ${item.first_name} ${item.last_name} ${item.respondent_details} ${item.incident_location}`.toLowerCase().includes(query.toLowerCase()))
  if (showWorkload) matching.sort((a, b) => a.created_at.localeCompare(b.created_at))
  const workload = [
    ['open', 'Need attention', complaints.filter((item) => item.status !== 'done').length, 'All complaints still being processed'],
    ['pending', 'Awaiting review', complaints.filter((item) => item.status === 'pending').length, 'New complaints to assess'],
    ['evaluating', 'Evaluating complaint', complaints.filter((item) => item.status === 'evaluating').length, 'Assessing the complaint'],
    ['investigating', 'Under investigation', complaints.filter((item) => item.status === 'investigating').length, 'Checking the facts and evidence'],
    ['report_preparation', 'Preparation of report', complaints.filter((item) => item.status === 'report_preparation').length, 'Preparing findings and recommendations'],
    ['done', 'Resolved', complaints.filter((item) => item.status === 'done').length, 'Completed complaints'],
  ]
  return <section className="sumbong-admin" aria-label="e-Sumbong complaints">{showWorkload && <div className="pacd-workload" aria-label="Complaint workload">{workload.map(([key, label, count, caption]) => <button type="button" className={`pacd-workload-card${status === key ? ' is-active' : ''}`} key={key} aria-pressed={status === key} disabled={loading || Boolean(error)} onClick={() => setStatus(key)}><span>{label}</span><strong>{loading || error ? '—' : count}</strong><small>{caption}</small></button>)}</div>}<div className="admin-toolbar"><label className="admin-search"><input type="search" aria-label="Search complaints" placeholder="Search reference, complainant, respondent…" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="admin-filter"><select aria-label="Filter complaints by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option>{showWorkload && <option value="open">Need attention (not done)</option>}{Object.entries(complaintStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>{showWorkload && <button className="dash-button dash-outline" type="button" disabled={loading} onClick={() => { setLoading(true); setError(''); setRetry((value) => value + 1) }}>Refresh complaints</button>}</div><p className="sumbong-hint">{loading ? 'Loading complaints' : error ? 'Unable to load complaints' : `${matching.length} matching complaints · ${complaints.length} total`}{showWorkload ? ' · Oldest submissions first' : ''} · Review concerns, access supporting evidence and update the processing stage for the complainant.</p>{error ? <p role="alert">{error} <button type="button" onClick={() => { setError(''); setLoading(true); setRetry((value) => value + 1) }}>Retry</button></p> : loading ? <p role="status">Loading complaints…</p> : matching.length ? matching.map((item) => <ComplaintReview key={item.reference} complaint={item} apiBase={apiBase} onSaved={(updated) => setComplaints((items) => items.map((record) => record.reference === updated.reference ? updated : record))} />) : <div className="sumbong-card sumbong-empty"><h3>No matching complaints.</h3><p>Submitted e-Sumbong complaints will appear here.</p></div>}</section>
}
