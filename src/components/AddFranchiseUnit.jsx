import { useState } from 'react'
import { api } from '../lib/auth'

export default function AddFranchiseUnit({ application, onSaved }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setSaving(true); setError('')
    try {
      const result = await api(`/admin/applications/${application.apiId}/units`, { method: 'POST', body: new FormData(form) })
      onSaved(result.application); form.reset()
    } catch (failure) { setError(failure.message) } finally { setSaving(false) }
  }
  if (!['new', 'renewal'].includes(application.application_type) || ['Approved', 'Rejected'].includes(application.status)) return null
  return <details className="admin-decision"><summary>Add a franchise unit</summary><p>Body numbers are assigned automatically. Each additional unit needs its OR/CR and must fit within the authorized unit limit.</p>
    <form onSubmit={submit}>
      {['mv', 'plate'].map((field) => <label key={field}>{({ mv: 'MV file number', body: 'Body number', plate: 'Plate number' })[field]}<input name={field} required maxLength={100} disabled={saving} /></label>)}
      <label>OR/CR document<input name="orcr" type="file" required accept="application/pdf,image/jpeg,image/png" disabled={saving} /></label>
      <button className="dash-button dash-primary" disabled={saving}>{saving ? 'Adding…' : 'Add unit for review'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  </details>
}
