import InspectionAttemptHistory from '../components/InspectionAttemptHistory.jsx'
import { useEffect, useRef, useState } from 'react'
import InspectionBookingOutcome from '../components/InspectionBookingOutcome.jsx'
import DocumentPreview from '../components/DocumentPreview.jsx'
import Dashboard from './Dashboard.jsx'
import Icon from '../components/PortalIcon.jsx'
import { api, useAuth } from '../lib/auth'
import { createUuid } from '../lib/uuid.js'
import './InspectionBooking.css'
import { bookingDate, bookingTime, bookingReference, bookingStatus } from '../lib/inspectionBooking.js'

const todayInManila = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

function AppointmentCalendar({ value, onChange, today, weekdays, closedDates, halfLoadWeekdays }) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, monthNumber] = month.split('-').map(Number)
  const first = new Date(Date.UTC(year, monthNumber - 1, 1))
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  function move(offset) { setMonth(new Date(Date.UTC(year, monthNumber - 1 + offset, 1)).toISOString().slice(0, 7)) }
  return <section className="inspection-calendar" aria-label="Appointment calendar">
    <div className="inspection-calendar-heading"><button type="button" aria-label="Previous month" disabled={month <= today.slice(0, 7)} onClick={() => move(-1)}>‹</button><h3>{new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first)}</h3><button type="button" aria-label="Next month" onClick={() => move(1)}>›</button></div>
    <div className="inspection-calendar-grid">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span className="inspection-weekday" key={day}>{day}</span>)}{Array.from({ length: first.getUTCDay() }, (_, index) => <span key={`blank-${index}`} />)}{Array.from({ length: days }, (_, index) => {
      const date = `${month}-${String(index + 1).padStart(2, '0')}`
      return <button type="button" key={date} disabled={date < today || !weekdays.includes(new Date(`${date}T12:00:00Z`).getUTCDay()) || closedDates.includes(date)} aria-label={bookingDate(date)} aria-pressed={value === date} className={`${value === date ? 'is-selected' : ''}${date === today ? ' is-today' : ''}${halfLoadWeekdays.includes(new Date(`${date}T12:00:00Z`).getUTCDay()) ? ' is-half-load' : ''}`} onClick={() => onChange(date)}>{index + 1}</button>
    })}</div>
    <p><span className="inspection-calendar-dot" />Weekdays only · Mon & Fri: half load · Philippine time</p>
  </section>
}

export default function InspectionBooking() {
  const user = useAuth()
  const [previewDocument, setPreviewDocument] = useState(null)
  const [options, setOptions] = useState(null)
  const [catalogs, setCatalogs] = useState([])
  const [bookings, setBookings] = useState([])
  const [step, setStep] = useState(0)
  const [purpose, setPurpose] = useState('')
  const [unitType, setUnitType] = useState('')
  const [route, setRoute] = useState('')
  const [documents, setDocuments] = useState({})
  const [details, setDetails] = useState({ requesting_party: user.name || '', body_number: '', address: '', driver_name: '', contact_number: user.contact_number || '', plate_number: '', engine_number: '', chassis_number: '' })
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [slotState, setSlotState] = useState({ date: '', slots: [], error: '' })
  const [slotRetry, setSlotRetry] = useState(0)
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(null)
  const [retry, setRetry] = useState(0)
  const submissionKey = useRef(createUuid())
  const form = useRef(null)
  const heading = useRef(null)
  useEffect(() => {
    let active = true
    Promise.all([api('/inspection/options'), api('/public/transport-routes'), api('/inspection/bookings')]).then(([settings, routes, history]) => {
      if (active) { setOptions(settings); setCatalogs(routes.catalogs); setBookings(history.bookings); setLoading(false) }
    }).catch((exception) => { if (active) { setError(exception.message); setLoading(false) } })
    return () => { active = false }
  }, [retry])
  useEffect(() => {
    if (!date) return
    let active = true
    api(`/inspection/availability?date=${encodeURIComponent(date)}`).then((result) => { if (active) setSlotState({ date, slots: result.slots, error: '' }) }).catch((exception) => { if (active) setSlotState({ date, slots: [], error: exception.message }) })
    return () => { active = false }
  }, [date, slotRetry])
  const selectedPurpose = options?.purposes[purpose]
  const requirements = Object.entries(selectedPurpose?.documents || {})
  const pedicab = purpose === 'pedicab'
  const routeOptions = pedicab ? options?.pedicab_routes || [] : (catalogs.find((catalog) => catalog.id === (purpose === 'special_permit' ? 'special_permit' : 'franchise'))?.routes || []).filter((item) => purpose === 'franchise' ? item.status === 'inactive' : !purpose.startsWith('mtop') || item.status === 'active')
  const selectedRoute = routeOptions.find((item) => item.code === route)
  const today = options?.today || todayInManila()

  function move(next) { setStep(next); setError(''); heading.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  function validate() {
    if (!form.current.reportValidity()) return false
    if (step === 0 && requirements.some(([key]) => !documents[key])) { setError('Please attach each applicable requirement before continuing.'); return false }
    return true
  }
  async function submit(event) {
    event.preventDefault()
    if (saving || !validate()) return
    if (step === 3 && (!date || !time)) { setError('Choose an available inspection date and time.'); return }
    if (step < 4) { move(step + 1); return }
    if (!date || !time || !consent) { setError('Choose an appointment date and time, and agree to the privacy consent.'); return }
    const body = new FormData()
    Object.entries({ ...details, submission_key: submissionKey.current, purpose, unit_type: unitType, route_code: route, requested_date: date, appointment_time: time, consent: '1' }).forEach(([key, value]) => body.set(key, value))
    requirements.forEach(([key]) => body.set(`documents[${key}]`, documents[key]))
    setSaving(true); setError('')
    try {
      const { booking } = await api('/inspection/bookings', { method: 'POST', body })
      setSuccess(booking); setBookings((items) => [booking, ...items.filter((item) => item.reference !== booking.reference)])
      heading.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (exception) { setError(exception.message); if (exception.status === 409) { setStep(3); setTime(''); setSlotRetry((value) => value + 1) } } finally { setSaving(false) }
  }

  return <Dashboard title="Book a Tricycle Inspection">
    <main className="inspection-page" id="dashboard-main">
      <a className="inspection-back" href="/dashboard"><Icon name="arrow" />Back to dashboard</a>
      <header className="inspection-hero"><div><span className="dash-eyebrow">CTTMD · INSPECTION APPOINTMENTS</span><h1>A safer ride starts<br />with an inspection.</h1><p>Book a tricycle or pedicab inspection. Prepare your requirements, tell us about your unit, and choose your appointment date and time.</p></div><div className="inspection-hero-icon"><Icon name="inspection" /><span>TRICYCLE INSPECTIONS<br />APPOINTMENT BOOKINGS SYSTEM</span></div></header>
      <div ref={heading} className="inspection-anchor" />
      {loading ? <div className="inspection-card" role="status">Loading booking options…</div> : !options ? <div className="inspection-card" role="alert"><p>{error}</p><button className="dash-button dash-primary" onClick={() => { setLoading(true); setError(''); setRetry((value) => value + 1) }}>Try again</button></div> : success ? <section className="inspection-success inspection-card" role="status"><span className="inspection-success-icon"><Icon name="check" /></span><span className="dash-eyebrow">BOOKING COMPLETE</span><h2>Appointment Confirmed ({bookingReference(success)})</h2><p>You have successfully booked an appointment in {options.office} on {new Intl.DateTimeFormat('en-PH', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${success.requested_date}T12:00:00Z`))} at {bookingTime(success.appointment_time)}.</p><p>Please monitor your email account regularly for any announcements regarding your appointment.</p><div className="inspection-success-summary"><strong>{bookingReference(success)}</strong><span>{bookingDate(success.requested_date)} · {bookingTime(success.appointment_time)}</span><span className="inspection-status inspection-status-confirmed">Confirmed</span></div><p>{success.purpose_label}<br />Unit type: {success.unit_type_label}<br />{success.route_code} · {success.route_name}</p><div className="inspection-actions"><a className="dash-button dash-outline" href="#inspection-bookings">View my bookings</a><button type="button" className="dash-button dash-primary" onClick={() => { setSuccess(null); setStep(0); setPurpose(''); setUnitType(''); setRoute(''); setDocuments({}); setDate(''); setTime(''); setConsent(false); submissionKey.current = createUuid() }}>Book another inspection<Icon name="arrow" /></button></div></section> : <div className="inspection-layout">
        <section className="inspection-card inspection-form-card">
          <ol className="inspection-steps" aria-label="Booking progress">{['Purpose', 'Operating route', 'Your details', 'Date & time', 'Review'].map((label, index) => <li className={step === index ? 'is-current' : step > index ? 'is-complete' : ''} key={label} aria-current={step === index ? 'step' : undefined}><span>{index < step ? <Icon name="check" /> : index + 1}</span><strong>{label}</strong></li>)}</ol>
          <form ref={form} onSubmit={submit}>
            <div className="inspection-step-title"><span className="dash-eyebrow">STEP {step + 1} OF 5</span><h2>{['What is your inspection for?', 'Where does your unit operate?', 'Tell us about the requesting party.', 'Select your preferred inspection date.', 'Review your inspection booking.'][step]}</h2><p>{['Choose a purpose and attach its applicable requirements.', 'Choose the route your tricycle or pedicab is operating. Zone labels help you find the correct route.', 'Enter your unit and contact details. The operator is linked to your cooperative account.', 'Appointments run Monday–Friday, 9 AM–4 PM. Mondays and Fridays operate at half load.', 'Check your appointment and contact information before confirming your booking.'][step]}</p></div>
            {step === 0 && <>
              <label className="inspection-field">Purpose of inspection <span aria-hidden="true">*</span><select required value={purpose} onChange={(event) => { setPurpose(event.target.value); setUnitType(event.target.value === 'pedicab' ? 'pedicab' : ''); setRoute(''); setDocuments({}); setError('') }}><option value="">Choose an inspection purpose</option>{Object.entries(options.purposes).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></label>
              <label className="inspection-field">Type of unit to be inspected <span aria-hidden="true">*</span><select name="unit_type" required disabled={pedicab} value={unitType} onChange={(event) => { setUnitType(event.target.value); setError('') }}><option value="">Choose a unit type</option>{Object.entries(options.unit_types).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>{pedicab && <small>Pedicab is selected automatically for Pedicab Operator’s Permit applications.</small>}</label>
              {selectedPurpose && <>
                <div className="inspection-requirements"><div className="inspection-requirements-heading"><Icon name="document" /><div><h3>Your applicable requirements</h3><p>{requirements.length ? 'Upload clear PDF, JPG, or PNG copies, up to 5 MB each.' : 'No document requirement is listed for this purpose.'}</p></div><span>{requirements.length}</span></div>{requirements.map(([key, label]) => <label className="inspection-upload" key={`${purpose}-${key}`}><span><Icon name={documents[key] ? 'check' : 'document'} /><strong>{label}</strong><small>{documents[key]?.name || 'Choose a document to attach'}</small></span><input type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label={`Upload ${label}`} onChange={(event) => { const file = event.target.files[0]; if (file?.size > 5 * 1024 * 1024) { setError('Each document must be 5 MB or smaller.'); event.target.value = ''; setDocuments((items) => ({ ...items, [key]: null })); return } setDocuments((items) => ({ ...items, [key]: file })); setError('') }} /></label>)}</div>

              </>}
            </>}
            {step === 2 && <><div className="inspection-fields">{[['requesting_party', 'Name of requesting party', 'name'], ['body_number', 'Body number', 'off'], ['address', 'Address', 'street-address'], ['driver_name', 'Driver’s name', 'off'], ['contact_number', 'Contact number', 'tel'], ['plate_number', 'Plate number', 'off'], ['engine_number', 'Engine number', 'off'], ['chassis_number', 'Chassis number', 'off']].map(([key, label, autoComplete]) => <label className="inspection-field" key={key}>{label}{!(pedicab && ['plate_number', 'engine_number', 'chassis_number'].includes(key)) && <span aria-hidden="true">*</span>}<input name={key} required={!(pedicab && ['plate_number', 'engine_number', 'chassis_number'].includes(key))} type={key === 'contact_number' ? 'tel' : 'text'} autoComplete={autoComplete} maxLength={key === 'address' ? 500 : key === 'contact_number' ? 40 : ['plate_number', 'body_number'].includes(key) ? 50 : ['engine_number', 'chassis_number'].includes(key) ? 100 : 160} value={details[key]} onChange={(event) => setDetails((items) => ({ ...items, [key]: event.target.value }))} />{pedicab && ['plate_number', 'engine_number', 'chassis_number'].includes(key) && <small>Optional for pedicab applications.</small>}</label>)}<label className="inspection-field">Operator (cooperative account)<input readOnly value={user.cooperative_name || ''} /></label><label className="inspection-field">Email address<input readOnly type="email" value={user.email || ''} /><small>Linked to your signed-in account.</small></label></div><label className="inspection-consent"><input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>I agree to the collection and use of the data that I will provide through this form by the CTTMD for the purpose of booking an appointment. I understand that the collection and use of this data, which may include personal and sensitive personal information, shall be in accordance with the <a href="https://privacy.gov.ph/data-privacy-act/" target="_blank" rel="noreferrer">Data Privacy Act of 2012</a>.</span></label></>}
            {step === 3 && <><AppointmentCalendar today={today} weekdays={options.weekdays} closedDates={options.closed_dates} halfLoadWeekdays={options.half_load_weekdays} value={date} onChange={(value) => { setDate(value); setTime('') }} />{date && <div className="inspection-time-slots"><h3>Choose an appointment time</h3><p>Philippine time · One vehicle per slot</p>{slotState.date !== date ? <p role="status">Checking available times…</p> : slotState.error ? <p role="alert">{slotState.error} <button type="button" onClick={() => setSlotRetry((value) => value + 1)}>Try again</button></p> : <div className="inspection-hour-windows">{Array.from({ length: 7 }, (_, index) => index + 9).map((hour) => <fieldset className="inspection-hour-window" key={hour}><legend>{bookingTime(`${String(hour).padStart(2, '0')}:00`)} – {bookingTime(`${String(hour + 1).padStart(2, '0')}:00`)}</legend><div>{slotState.slots.filter((slot) => Number(slot.time.split(':')[0]) === hour).map((slot) => <button type="button" key={slot.time} disabled={!slot.available} aria-pressed={time === slot.time} onClick={() => setTime(slot.time)}>{bookingTime(slot.time)}{!slot.available && <small>{options.half_load_weekdays.includes(new Date(`${date}T12:00:00Z`).getUTCDay()) && slot.time.endsWith(':30') ? 'WFH · half load' : 'Unavailable'}</small>}</button>)}</div></fieldset>)}</div>}</div>}<div className="inspection-selected-date"><Icon name="clock" /><div><span>YOUR PREFERRED DATE</span><strong>{date ? `${bookingDate(date)}${time ? ` · ${bookingTime(time)}` : ''}` : 'Select a date on the calendar'}</strong><small>Monday–Friday · 9:00 AM–4:00 PM · Half load on Mondays and Fridays.</small></div></div></>}
            {step === 1 && <><div className="inspection-purpose-banner"><Icon name="permit" /><span>{selectedPurpose?.label}</span></div>                <label className="inspection-field">Operating route <span aria-hidden="true">*</span>{pedicab && !routeOptions.length ? <input required value={route} maxLength={160} placeholder="Enter your pedicab route or operating area" onChange={(event) => setRoute(event.target.value)} /> : <select name="route_code" required value={route} onChange={(event) => setRoute(event.target.value)}><option value="">Choose your operating route</option>{routeOptions.map((item) => <option key={item.code} value={item.code}>{item.code} — {item.name}{!pedicab && ` · ${{ B: 'Blue Zone', G: 'Green Zone', R: 'Red Zone', Y: 'Yellow Zone' }[item.code[0]] || 'Zone not specified'}`}</option>)}</select>}<small>{pedicab && !routeOptions.length ? 'Enter the route for CTTMD review while the official pedicab route list is being configured.' : purpose.startsWith('mtop') ? `${routeOptions.length} active routes for MTOP applications.` : purpose === 'franchise' ? `${routeOptions.length} remaining inactive routes for franchise inspection bookings.` : `${routeOptions.length} routes in this application catalog.`}</small></label>{!routeOptions.length && !pedicab && <p className="inspection-error">No eligible routes are currently available for this purpose.</p>}</>}
            {step === 4 && <section className="inspection-review" aria-label="Review inspection booking"><div className="inspection-review-heading"><Icon name="clock" /><h3>Appointment details</h3><button type="button" onClick={() => move(3)}>Edit schedule</button></div><dl>{[['Name of requesting party', details.requesting_party], ['Purpose of inspection', selectedPurpose?.label], ['Type of unit', options.unit_types[unitType]], ['Operating route', `${route} — ${selectedRoute?.name || route}${!pedicab && selectedRoute ? ` · ${{ B: 'Blue Zone', G: 'Green Zone', R: 'Red Zone', Y: 'Yellow Zone' }[route[0]] || ''}` : ''}`], ['Date', date ? bookingDate(date) : 'Not selected'], ['Time', time ? `${bookingTime(time)} (Philippine time)` : 'Not selected'], ['Inspection venue', options.office]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><div className="inspection-review-heading"><Icon name="user" /><h3>Requesting party & vehicle</h3><button type="button" onClick={() => move(2)}>Edit details</button></div><dl>{[['Body number', details.body_number], ['Operator', user.cooperative_name], ['Address', details.address], ['Driver’s name', details.driver_name], ['Plate number', details.plate_number || 'Not applicable'], ['Engine number', details.engine_number || 'Not applicable'], ['Chassis number', details.chassis_number || 'Not applicable']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><div className="inspection-review-heading"><Icon name="mail" /><h3>Contact information</h3></div><dl><div><dt>Contact number</dt><dd>{details.contact_number}</dd></div><div><dt>Email</dt><dd>{user.email}</dd></div></dl><p className="inspection-review-note">Your slot will be reserved and your appointment confirmed when you select Booking confirmation. You can review future announcements using your account email.</p></section>}
            {error && <p className="inspection-error" role="alert">{error}</p>}
            <div className="inspection-form-actions">{step > 0 ? <button className="dash-button dash-outline" type="button" disabled={saving} onClick={() => move(step - 1)}>Back</button> : <span>Fields marked * are required.</span>}<button className="dash-button dash-primary" type="submit" disabled={saving}>{saving ? 'Saving your request…' : step === 4 ? 'Booking confirmation' : 'Continue'}<Icon name="arrow" /></button></div>
          </form>
        </section>
        <aside className="inspection-summary inspection-card"><span className="inspection-summary-icon"><Icon name="inspection" /></span><span className="dash-eyebrow">YOUR BOOKING AT A GLANCE</span><h2>One step closer<br />to a safer ride.</h2><dl><div><dt>Inspection purpose</dt><dd>{selectedPurpose?.label || 'Choose a purpose to get started'}</dd></div><div><dt>Operating route</dt><dd>{route ? `${route}${selectedRoute ? ` · ${selectedRoute.name}` : ''}` : 'Not selected yet'}</dd></div><div><dt>Requirements</dt><dd>{selectedPurpose ? `${requirements.filter(([key]) => documents[key]).length} of ${requirements.length} attached` : 'Based on your purpose'}</dd></div><div><dt>Preferred date</dt><dd>{date ? `${bookingDate(date)}${time ? ` · ${bookingTime(time)}` : ''}` : 'Choose in step 4'}</dd></div></dl><div className="inspection-summary-note"><Icon name="clock" /><p>Review your details in step 5. Booking confirmation reserves your selected date and time.</p></div></aside>
      </div>}
      <section className="inspection-history" id="inspection-bookings"><div className="inspection-history-heading"><div><span className="dash-eyebrow">KEEP TRACK</span><h2>My inspection bookings</h2></div><span>{bookings.length} {bookings.length === 1 ? 'request' : 'requests'}</span></div>{bookings.length ? <div className="inspection-history-list">{bookings.map((booking) => <article className="inspection-card" id={`inspection-${booking.reference}`} key={booking.reference}><div><strong>{bookingReference(booking)}</strong><span className={`inspection-status inspection-status-${booking.status}`}>{bookingStatus(booking.status)}</span>{booking.inspection_result && <span className={`inspection-result inspection-result-${booking.inspection_result}`}>{booking.inspection_result === 'pass' ? 'Inspected — Passed' : 'Inspected — For Reinspection'}</span>}</div><h3>{booking.purpose_label}</h3><p>Unit type: {booking.unit_type_label}</p><p>{booking.route_code} · {booking.route_name}</p><p><Icon name="clock" />{bookingDate(booking.requested_date)}{booking.appointment_time ? ` · ${bookingTime(booking.appointment_time)} (Philippine time)` : ' · Time awaiting confirmation'}</p>{booking.review_notes && <p className="inspection-review-note">CTTMD: {booking.review_notes}</p>}<InspectionAttemptHistory booking={booking} /><InspectionBookingOutcome booking={booking} today={today} onPreview={setPreviewDocument} onBooked={(updated) => setBookings((items) => items.map((item) => item.reference === updated.reference ? updated : item))} /><div className="inspection-history-documents">{booking.documents.map((document) => <button type="button" key={document.key} onClick={() => setPreviewDocument(document)}>View {document.label} <Icon name="document" /></button>)}</div></article>)}</div> : <div className="inspection-card inspection-empty"><Icon name="clock" /><h3>Your first booking starts here.</h3><p>Your requests and confirmed appointments will appear in this space.</p></div>}</section>
      {previewDocument && <DocumentPreview document={previewDocument} onClose={() => setPreviewDocument(null)} />}
    </main>
  </Dashboard>
}
