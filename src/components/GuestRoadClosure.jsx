import { useRef, useState } from 'react'
import Icon from './PortalIcon.jsx'
import './GuestRoadClosure.css'

const initialDetails = { organizer: '', activity: '', start: '', end: '', referenceType: 'Executive Order', referenceNumber: '' }
const formatSchedule = (value) => new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

export default function GuestRoadClosure() {
  const [details, setDetails] = useState(initialDetails)
  const [reviewing, setReviewing] = useState(false)
  const heading = useRef(null)
  const hours = details.start && details.end ? (new Date(details.end) - new Date(details.start)) / 3600000 : 0
  const duration = hours > 0 ? `${Number(hours.toFixed(2))} ${hours === 1 ? 'hour' : 'hours'}` : 'Set the activity schedule'

  function update(event) {
    const { name, value } = event.target
    event.target.form.elements.end.setCustomValidity('')
    setDetails((current) => ({ ...current, [name]: value }))
  }

  function review(event) {
    event.preventDefault()
    const endInput = event.currentTarget.elements.end
    endInput.setCustomValidity(hours > 0 ? '' : 'Choose an end date and time after the activity starts.')
    if (!event.currentTarget.reportValidity()) return
    setDetails((current) => ({ ...current, organizer: current.organizer.trim(), activity: current.activity.trim(), referenceNumber: current.referenceNumber.trim() }))
    setReviewing(true)
    focusHeading()
  }

  function focusHeading() {
    requestAnimationFrame(() => heading.current?.focus())
  }

  return <section className="road-closure" aria-labelledby="road-closure-title">
    <div className="road-heading">
      <div><h1 id="road-closure-title" ref={heading} tabIndex={-1}>{reviewing ? 'Review your road closure details' : 'Road closure order of payment'}</h1><p>{reviewing ? 'Check the information below before printing your request summary.' : 'Planning an activity? Prepare your road closure payment request here, without creating an account.'}</p></div>
      <span className="road-public"><Icon name="user" /> No account needed</span>
    </div>
    <ol className="road-steps" aria-label="Request progress">
      <li aria-current={!reviewing ? 'step' : undefined}><span>{reviewing ? <Icon name="check" /> : '1'}</span>Activity details</li>
      <li aria-current={reviewing ? 'step' : undefined}><span>2</span>Review request</li>
    </ol>
    <div className="road-layout">
      <div className="road-form-surface">
        {reviewing ? <div className="road-review">
          <h2>Request summary</h2><p className="road-muted">Road closure · City Government of Butuan</p>
          <dl>{[
            ['Proponent / organizer', details.organizer], ['Title of activity', details.activity],
            ['Activity starts', formatSchedule(details.start)], ['Activity ends', formatSchedule(details.end)],
            ['Number of hours', duration], [details.referenceType === 'Executive Order' ? 'Executive Order number' : 'Ordinance number', details.referenceNumber],
          ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <div className="road-notice"><Icon name="document" /><p>This is a request summary, not an issued order of payment. No request has been submitted and no payment is due through this page. Contact CTTMD for assessment and issuance.</p></div>
          <div className="road-actions"><button type="button" className="guest-button guest-outline" onClick={() => { setReviewing(false); focusHeading() }}>Edit details</button><button type="button" className="guest-button guest-primary" onClick={() => window.print()}><Icon name="document" /> Print request summary</button></div>
        </div> : <form onSubmit={review}>
          <h2>Tell us about your activity</h2><p className="road-muted">All fields are required. Enter the details as they appear in your supporting document.</p>
          <fieldset><legend>Organizer &amp; activity</legend>
            <label htmlFor="road-organizer">Name of proponent or organizer<input id="road-organizer" name="organizer" autoComplete="organization" placeholder="Enter the person or organization’s name" value={details.organizer} onChange={update} required maxLength={200} pattern=".*\S.*" /></label>
            <label htmlFor="road-activity">Title of activity<input id="road-activity" name="activity" placeholder="Enter the official activity title" value={details.activity} onChange={update} required maxLength={250} pattern=".*\S.*" /></label>
          </fieldset>
          <fieldset><legend>Activity schedule</legend><p className="road-field-hint" id="road-schedule-hint">Use the local date and time in Butuan City. For an overnight activity, select the following day as the end date.</p>
            <div className="road-field-row"><label htmlFor="road-start">Start date &amp; time<input id="road-start" type="datetime-local" name="start" value={details.start} onChange={update} aria-describedby="road-schedule-hint" required /></label><label htmlFor="road-end">End date &amp; time<input id="road-end" type="datetime-local" name="end" value={details.end} onChange={update} aria-describedby="road-schedule-hint" required /></label></div>
            <div className="road-duration"><Icon name="clock" /><span>Number of hours<output aria-live="polite">{duration}</output></span><small>Calculated from your schedule</small></div>
          </fieldset>
          <fieldset><legend>Legal reference</legend><div className="road-field-row"><label htmlFor="road-reference-type">Reference document<select id="road-reference-type" name="referenceType" value={details.referenceType} onChange={update}><option>Executive Order</option><option>Ordinance</option></select></label><label htmlFor="road-reference-number">{details.referenceType === 'Executive Order' ? 'EO number' : 'Ordinance number'}<input id="road-reference-number" name="referenceNumber" value={details.referenceNumber} onChange={update} placeholder="Enter the document number" required maxLength={100} pattern=".*\S.*" /></label></div></fieldset>
          <div className="road-actions"><span>Review your details before printing.</span><button className="guest-button guest-primary" type="submit">Review request <Icon name="arrow" /></button></div>
        </form>}
      </div>
      <aside className="road-aside" aria-label="About this service">
        <Icon name="receipt" /><h2>A simpler start to your request.</h2><p>Prepare the information needed for your road closure order of payment in one place.</p>
        <h3>Have these details ready</h3><ul><li>Name of the proponent or organizer</li><li>Activity title and complete schedule</li><li>Executive Order or Ordinance number</li></ul>
        <div className="road-service-note"><strong>About issuance</strong><p>Online issuance is not yet available. This form prepares a printable summary for CTTMD assessment. Fees and the official order of payment must be confirmed with the office.</p></div>
        <a href="mailto:cttmd@butuan.gov.ph"><Icon name="mail" /><span>Need assistance?<strong>Contact CTTMD</strong></span><Icon name="arrow" /></a>
      </aside>
    </div>
  </section>
}
