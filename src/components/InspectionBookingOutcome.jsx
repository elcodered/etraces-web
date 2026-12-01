import { useEffect, useState } from 'react'
import { api } from '../lib/auth'
import { bookingTime } from '../lib/inspectionBooking.js'

export default function InspectionBookingOutcome({ booking, today, onBooked, onPreview }) {
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [slots, setSlots] = useState([])
  const [loadedDate, setLoadedDate] = useState('')
  const [consent, setConsent] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!date) return
    let active = true
    api(`/inspection/availability?date=${encodeURIComponent(date)}`).then((result) => { if (active) { setSlots(result.slots); setLoadedDate(date) } }).catch((exception) => { if (active) setError(exception.message) })
    return () => { active = false }
  }, [date, retry])
  async function submit(event) {
    event.preventDefault()
    if (saving || !date || !time || !consent) return
    setSaving(true); setError('')
    try {
      const result = await api(`/inspection/bookings/${booking.reference}/reinspection`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requested_date: date, appointment_time: time, consent }) })
      onBooked(result.booking)
    } catch (exception) { setError(exception.message); setTime(''); setLoadedDate(''); setRetry((value) => value + 1) } finally { setSaving(false) }
  }
  if (!booking.inspection_result) return booking.outcome_message ? <section className="inspection-outcome"><h3>Reinspection schedule submitted</h3><p>{booking.outcome_message}</p></section> : null
  const requiresBooking = booking.inspection_result === 'fail'
  return <section className={`inspection-outcome inspection-outcome-${booking.inspection_result}`}><h3>{booking.inspection_result === 'pass' ? 'Inspected — Passed' : 'Inspected — For Reinspection'}</h3><p>{booking.outcome_message}</p>{booking.certificate && <button type="button" className="dash-button dash-outline" onClick={() => onPreview(booking.certificate)}>View Certificate of Roadworthiness</button>}{requiresBooking && <form onSubmit={submit}><div className="inspection-rebooking-fields"><label className="inspection-field">New inspection date *<input type="date" min={today} required value={date} disabled={saving} onChange={(event) => { setDate(event.target.value); setTime(''); setError('') }} /></label><label className="inspection-field">Available time *<select required disabled={saving || !date || loadedDate !== date} value={time} onChange={(event) => setTime(event.target.value)}><option value="">{!date ? 'Choose a date first' : loadedDate !== date ? 'Loading available times…' : 'Choose an available time'}</option>{loadedDate === date && slots.filter((slot) => slot.available).map((slot) => <option key={slot.time} value={slot.time}>{bookingTime(slot.time)}</option>)}</select><small>Philippine time. Your existing code is retained. This schedule needs approval.</small></label></div>{date && loadedDate === date && !slots.some((slot) => slot.available) && <p role="status">No available times on this date. Please choose another date.</p>}<label className="inspection-rebooking-consent"><input type="checkbox" checked={consent} required disabled={saving} onChange={(event) => setConsent(event.target.checked)} />I agree to use my saved unit details and documents for this reinspection booking and consent to CTTMD processing this request.</label><button className="dash-button dash-primary" disabled={saving || !time || !consent}>{saving ? 'Booking…' : 'Reschedule reinspection'}</button>{error && <p role="alert">{error}</p>}</form>}</section>
}
