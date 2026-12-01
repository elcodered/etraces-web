import { useState } from 'react'
import { api, useAuth } from '../lib/auth'

export default function SpecialPermitCompletion({ application, onSaved }) {
  const user = useAuth()
  const role = user.access_role || user.role
  const [file, setFile] = useState(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  if (application.application_type !== 'special_permit' || !application.completion) return null
  const stage = application.processing?.stage
  const canUploadReceipt = role === 'client' && stage === 'awaiting_receipt'
  const canUploadPermit = role === 'admin' && ['verified', 'completed'].includes(stage)
  const paused = ['Needs changes', 'Rejected'].includes(application.status)
  const type = canUploadReceipt ? 'receipt' : 'permit'
  async function upload(event) {
    event.preventDefault()
    if (!file || saving) return
    setSaving(true); setMessage('')
    try {
      const body = new FormData(); body.set('file', file)
      const result = await api(`/franchise/applications/${encodeURIComponent(application.id)}/completion-files/${type}`, { method: 'POST', body })
      setFile(null); setMessage(result.message); event.target.reset(); onSaved(result.application)
    } catch (failure) { setMessage(failure.message) } finally { setSaving(false) }
  }
  return <section className="permit-admin-next" aria-label="Special Permit payment and issuance">
    {application.completion.receipt && <p>Fare Matrix payment receipt: <a className="admin-link" href={application.completion.receipt.url} target="_blank" rel="noreferrer">View {application.completion.receipt.filename} ↗</a></p>}
    {role === 'admin' && application.completion.permit && <p>Issued Special Permit: <a className="admin-link" href={application.completion.permit.url} target="_blank" rel="noreferrer">View {application.completion.permit.filename} ↗</a></p>}
    {(canUploadReceipt || canUploadPermit) && <form onSubmit={upload}><h3>{canUploadReceipt ? 'Upload original receipt of Fare Matrix Payment' : 'Upload issued Special Permit'}</h3><p>{canUploadReceipt ? 'Upload a clear scan or photo of your original receipt. An administrator will verify it.' : 'Attach the issued, signed Special Permit PDF for the applicant to download after completion.'}</p><label className="inspection-field">{canUploadReceipt ? 'Original payment receipt · PDF, JPG, or PNG · up to 5 MB' : 'Special Permit PDF · up to 5 MB'}<input type="file" required accept={canUploadReceipt ? 'application/pdf,image/jpeg,image/png' : 'application/pdf'} disabled={saving || paused} onChange={(event) => setFile(event.target.files[0] || null)} /></label><button type="submit" className="dash-button dash-primary" disabled={!file || saving || paused}>{saving ? 'Uploading…' : canUploadReceipt ? 'Upload receipt for verification' : 'Upload Special Permit'}</button></form>}
    {stage === 'awaiting_receipt' && role === 'admin' && !application.completion.receipt && <p>Waiting for the applicant to upload the Fare Matrix payment receipt before verification.</p>}
    {stage === 'completed' && role === 'client' && !application.completion.permit && <p>You may claim your Special Permit at Libertad, Sports Complex. The digital copy has not been uploaded yet.</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
