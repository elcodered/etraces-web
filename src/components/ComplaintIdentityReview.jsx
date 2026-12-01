import { useState } from 'react'
import { api } from '../lib/auth'
import { identityStatuses } from '../lib/complaints.js'
import DocumentPreview from './DocumentPreview.jsx'

export default function ComplaintIdentityReview({ complaint, apiBase, onSaved }) {
  const [status, setStatus] = useState(complaint.identity_verification_status === 'not_provided' ? 'pending' : complaint.identity_verification_status)
  const [notes, setNotes] = useState('')
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const identity = complaint.identity_document
  async function save(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true); setError(''); setMessage('')
    try {
      const result = await api(`${apiBase}/${complaint.reference}/identity-verification`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, notes: notes.trim() || null }) })
      onSaved(result.complaint); setNotes(''); setMessage('ID verification saved.')
    } catch (exception) { setError(exception.message) } finally { setSaving(false) }
  }
  return <section className="sumbong-identity-review" aria-label="Private ID verification"><div className="sumbong-review-heading"><h3>ID verification</h3><span className="sumbong-status">{identityStatuses[complaint.identity_verification_status]}</span></div><p className="sumbong-hint">ID documents and verification notes are restricted to authorized personnel.</p>{identity ? <><div className="sumbong-id-file"><span>{identity.name}</span><button type="button" className="dash-button dash-outline" onClick={() => setPreview(true)}>View uploaded ID</button></div><form onSubmit={save}><label className="sumbong-field">Verification result<select value={status} disabled={saving} onChange={(event) => setStatus(event.target.value)}>{['pending', 'verified', 'rejected'].map((key) => <option key={key} value={key}>{identityStatuses[key]}</option>)}</select></label><label className="sumbong-field">Private verification notes{status === 'rejected' && <span>*</span>}<textarea rows={3} value={notes} maxLength={3000} required={status === 'rejected'} disabled={saving} onChange={(event) => setNotes(event.target.value)} placeholder="Record your ID check or describe what needs clarification." /></label><div className="sumbong-actions"><button className="dash-button dash-primary" disabled={saving}>{saving ? 'Saving…' : 'Save ID verification'}</button></div>{error && <p className="sumbong-error" role="alert">{error}</p>}{message && <p role="status">{message}</p>}</form>{complaint.identity_reviews.length > 0 && <details className="sumbong-id-history"><summary>Verification history ({complaint.identity_reviews.length})</summary><ul>{complaint.identity_reviews.map((review, index) => <li key={index}><strong>{identityStatuses[review.status]}</strong><time>{new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(`${review.created_at.replace(' ', 'T')}Z`))} · Philippine time</time>{review.notes && <p>{review.notes}</p>}</li>)}</ul></details>}</> : <p className="sumbong-hint">This complaint was submitted before ID uploads were required. No ID is available for verification.</p>}{preview && <DocumentPreview document={{ url: identity.url, label: 'Complainant ID for verification' }} onClose={() => setPreview(false)} />}</section>
}
