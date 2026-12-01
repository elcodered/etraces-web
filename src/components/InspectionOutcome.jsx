import { useState } from 'react'
import { api } from '../lib/auth'

export default function InspectionOutcome({ booking, onSaved, onPreview }) {
  const [choice, setChoice] = useState(booking.inspection_result === 'pass' && !booking.certificate ? 'pass' : '')
  const [certificate, setCertificate] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    if (saving || !choice) return
    setSaving(true); setError('')
    try {
      const body = new FormData()
      body.append('_method', 'PATCH'); body.append('status', 'inspected'); body.append('inspection_result', choice)
      if (certificate && choice === 'pass') body.append('certificate', certificate)
      const result = await api(`/admin/inspection/bookings/${booking.reference}`, { method: 'POST', body })
      onSaved(result.booking); setChoice(''); setCertificate(null)
    } catch (exception) { setError(exception.message) } finally { setSaving(false) }
  }
  if (booking.inspection_result === 'fail' || (booking.inspection_result === 'pass' && booking.certificate)) return <section className={`inspection-outcome inspection-outcome-${booking.inspection_result}`}><h3>{booking.inspection_result === 'pass' ? 'Inspected — Passed' : 'Inspected — For Reinspection'}</h3><p>{booking.outcome_message}</p>{booking.certificate && <button type="button" className="dash-button dash-outline" onClick={() => onPreview(booking.certificate)}>View Certificate of Roadworthiness</button>}</section>
  if (booking.status !== 'inspected') return null
  return <section className="inspection-outcome"><h3>Record inspection outcome</h3><p>Choose the outcome after inspecting the unit. A passed inspection requires its Certificate of Roadworthiness.</p><div className="inspection-outcome-actions">{[['pass', 'Inspected — Passed'], ['fail', 'Inspected — For Reinspection']].filter(([value]) => booking.inspection_result !== 'pass' || value === 'pass').map(([value, label]) => <button key={value} type="button" className={`dash-button ${choice === value ? 'dash-primary' : 'dash-outline'}`} aria-pressed={choice === value} disabled={saving} onClick={() => { setChoice(value); setError('') }}>{label}</button>)}</div>{choice && <form onSubmit={submit}>{choice === 'pass' ? <label className="inspection-field">Certificate of Roadworthiness *<input type="file" required accept="application/pdf,image/jpeg,image/png" disabled={saving} onChange={(event) => setCertificate(event.target.files[0] || null)} /><small>PDF, JPG or PNG, up to 5 MB. Saving marks the inspection as passed and completes this inspection.</small></label> : <p>The cooperative will be prompted to book another date and time. The same booking and unique code will return for approval.</p>}<button className="dash-button dash-primary" disabled={saving || (choice === 'pass' && !certificate)}>{saving ? 'Saving…' : choice === 'pass' ? 'Upload COR and mark as passed' : 'Mark for reinspection'}</button></form>}{error && <p role="alert">{error}</p>}</section>
}
