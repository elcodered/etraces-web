import InspectionAttemptHistory from './InspectionAttemptHistory.jsx'
import { useEffect, useState } from 'react'
import { api } from '../lib/auth'
import InspectionOutcome from './InspectionOutcome.jsx'
import DocumentPreview from './DocumentPreview.jsx'
import Icon from './PortalIcon.jsx'
import { bookingDate, bookingTime, bookingReference, bookingStatus, inspectionRemark } from '../lib/inspectionBooking.js'
import '../pages/InspectionBooking.css'

function BookingReview({ booking, onSaved }) {
  const [previewDocument, setPreviewDocument] = useState(null)
  const [status, setStatus] = useState(booking.status)
  const [time, setTime] = useState(booking.appointment_time || '')
  const [notes, setNotes] = useState(booking.review_notes || '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  async function save(event) {
    event.preventDefault(); setSaving(true); setMessage('')
    try {
      const result = await api(`/admin/inspection/bookings/${booking.reference}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, appointment_time: time || null, review_notes: notes || null, inspection_result: null }) })
      onSaved(result.booking); setMessage('Appointment review saved.')
    } catch (error) { setMessage(error.message) } finally { setSaving(false) }
  }
  return <details className="inspection-admin-booking inspection-card"><summary><span><strong>{bookingReference(booking)}</strong><small>{booking.requesting_party} · {booking.purpose_label}</small></span><span>{bookingDate(booking.requested_date)}{booking.appointment_time && ` · ${bookingTime(booking.appointment_time)}`}</span><span className={`inspection-status inspection-status-${booking.status}`}>{inspectionRemark(booking)}</span><Icon name="chevron" /></summary>
    <dl className="inspection-admin-details">{[['Type of unit', booking.unit_type_label], ['Operating route', `${booking.route_code} · ${booking.route_name}`], ['Requesting party', booking.requesting_party], ['Body number', booking.body_number || 'Not recorded'], ['Operator (cooperative)', booking.operator || booking.registered_owner], ['Address', booking.address || 'Not recorded'], ['Email', booking.contact_email || 'Not recorded'], ['Driver', booking.driver_name], ['Contact number', booking.contact_number], ['Plate number', booking.plate_number || 'Not applicable'], ['Engine number', booking.engine_number || 'Not applicable'], ['Chassis number', booking.chassis_number || 'Not applicable']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="inspection-history-documents">{booking.documents.map((document) => <button type="button" key={document.key} onClick={() => setPreviewDocument(document)}>View {document.label}<Icon name="document" /></button>)}{!booking.documents.length && <span>No documents required for this purpose.</span>}</div>
    <InspectionAttemptHistory booking={booking} />
    <InspectionOutcome booking={booking} onSaved={onSaved} onPreview={setPreviewDocument} />
    {!booking.inspection_result && <form onSubmit={save}><div className="inspection-admin-review"><label className="inspection-field">Inspection remarks<select aria-label="Inspection remarks" value={['forfeited', 'inspected'].includes(status) ? status : ''} onChange={(event) => { setStatus(event.target.value || 'confirmed') }}><option value="">Not yet marked</option><option value="forfeited">Forfeit of Appointment Booking</option><option value="inspected">{bookingStatus('inspected')}</option></select></label>{!['forfeited', 'inspected'].includes(status) && <label className="inspection-field">Booking status<select value={status} onChange={(event) => setStatus(event.target.value)}>{['requested', 'confirmed', 'cancelled', ...(booking.status === 'completed' ? ['completed'] : [])].map((value) => <option key={value} value={value}>{bookingStatus(value)}</option>)}</select></label>}<label className="inspection-field">Appointment time<input type="time" required={['requested', 'confirmed'].includes(status)} value={time} onChange={(event) => setTime(event.target.value)} /><small>Philippine time. Changing the time checks slot availability.</small></label><label className="inspection-field">Message to applicant<textarea rows={3} value={notes} maxLength={3000} onChange={(event) => setNotes(event.target.value)} /></label></div><button className="dash-button dash-primary" disabled={saving}>{saving ? 'Saving…' : 'Save review'}</button>{message && <p role="status">{message}</p>}</form>}
    {previewDocument && <DocumentPreview document={previewDocument} onClose={() => setPreviewDocument(null)} />}
  </details>
}

export default function InspectionBookingManagement() {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    api('/inspection/bookings').then((result) => { if (active) { setBookings(result.bookings); setLoading(false) } }).catch((exception) => { if (active) { setError(exception.message); setLoading(false) } })
    return () => { active = false }
  }, [retry])
  const matching = bookings.filter((booking) => (status === 'all' || (status === 'passed' ? booking.inspection_result === 'pass' : status === 'reinspection' ? booking.inspection_result === 'fail' : status === 'inspected' ? booking.status === 'inspected' && !booking.inspection_result : status === booking.status)) && `${booking.reference} ${booking.confirmation_code || ''} ${booking.requesting_party} ${booking.registered_owner} ${booking.route_code} ${booking.driver_name} ${booking.unit_type_label}`.toLowerCase().includes(query.toLowerCase()))
  return <section className="inspection-admin" aria-label="Inspection appointment bookings"><div className="inspection-admin-stats">{[['requested', 'Awaiting confirmation'], ['confirmed', 'Confirmed appointments'], ['inspected', bookingStatus('inspected')], ['passed', 'Inspected — Passed'], ['reinspection', 'For Reinspection']].map(([key, label]) => <div className="inspection-card" key={key}><strong>{bookings.filter((booking) => key === 'passed' ? booking.inspection_result === 'pass' : key === 'reinspection' ? booking.inspection_result === 'fail' : key === 'inspected' ? booking.status === 'inspected' && !booking.inspection_result : booking.status === key).length}</strong><span>{label}</span></div>)}</div><div className="admin-toolbar"><label className="admin-search"><Icon name="inspection" /><input aria-label="Search inspection bookings" type="search" placeholder="Search requesting party, owner, route…" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="admin-filter"><select aria-label="Filter inspection status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="passed">Inspected — Passed</option><option value="reinspection">Inspected — For Reinspection</option>{['requested', 'confirmed', 'inspected', 'forfeited', 'cancelled', 'completed'].map((value) => <option key={value} value={value}>{bookingStatus(value)}</option>)}</select></label></div><p className="inspection-admin-note">Manage confirmed appointments and review supporting documents. Appointments run 9 AM–4 PM, with half load on Mondays and Fridays.</p>{error ? <p role="alert">{error} <button onClick={() => { setError(''); setLoading(true); setRetry((value) => value + 1) }}>Try again</button></p> : loading ? <p role="status">Loading inspection appointments…</p> : !matching.length ? <div className="inspection-card inspection-empty"><Icon name="clock" /><h3>No matching inspection bookings</h3><p>Appointment requests will appear here when clients submit their bookings.</p></div> : <div className="inspection-admin-list">{matching.map((booking) => <BookingReview key={booking.reference} booking={booking} onSaved={(updated) => setBookings((items) => items.map((item) => item.reference === updated.reference ? updated : item))} />)}</div>}</section>
}
