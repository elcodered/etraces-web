import { useEffect, useRef, useState } from 'react'
import seal from '../assets/images/Butuan_logo.png'
import ThemeToggle from '../components/ThemeToggle.jsx'
import ComplaintReference from '../components/ComplaintReference.jsx'
import ComplaintTracking from '../components/ComplaintTracking.jsx'
import './Dashboard.css'
import './GuestGuide.css'
import Icon from '../components/PortalIcon.jsx'
import ComplaintDetails from '../components/ComplaintDetails.jsx'
import { api } from '../lib/auth'
import { createUuid } from '../lib/uuid.js'
import { privacyNotice, consentNotice, complaintStatuses, complaintTrackingUrl } from '../lib/complaints.js'
import './ESumbong.css'

const steps = ['Personal information', 'Complaint details', 'Complaint narrative', 'Relief prayed', 'Supporting evidence', 'Review and submit']
const emptyForm = { first_name: '', middle_name: '', last_name: '', address: '', date_of_birth: '', sex: '', contact_number: '', email: '', respondent_details: '', incident_date: '', incident_time: '', incident_location: '', narrative: '', relief_prayed: '', evidence_link: '' }
const fieldSteps = { identity_document: 1, first_name: 1, middle_name: 1, last_name: 1, address: 1, date_of_birth: 1, sex: 1, contact_number: 1, email: 1, respondent_details: 2, incident_date: 2, incident_time: 2, incident_location: 2, narrative: 3, relief_prayed: 4, evidence_link: 5, photos: 5, consent: 0 }

export default function ESumbong() {
  const initialForm = () => ({ ...emptyForm })
  const [form, setForm] = useState(initialForm)
  const [step, setStep] = useState(0)
  const [consent, setConsent] = useState(false)
  const [photos, setPhotos] = useState([])
  const [identityDocument, setIdentityDocument] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(null)
  const submissionKey = useRef(createUuid())
  const savingRef = useRef(false)
  const heading = useRef(null)
  const [today] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
  useEffect(() => { document.title = 'e-Sumbong | CTTMD-PACD' }, [])
  useEffect(() => { heading.current?.focus() }, [step, submitted])
  function move(next) { setError(''); setStep(next) }
  function update(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })) }
  function field(name, label, { type = 'text', optional = false, maxLength = 1000, ...props } = {}) {
    return <label className="sumbong-field">{label}{optional ? <small>Optional</small> : <span aria-hidden="true">*</span>}<input name={name} type={type} value={form[name]} onChange={update} required={!optional} maxLength={maxLength} aria-describedby={name === 'email' ? 'complaint-email-help' : undefined} {...props} />{name === 'email' && <small id="complaint-email-help">We’ll email your reference number and processing-stage updates, with a link to track your complaint.</small>}</label>
  }
  function selectPhotos(event) {
    const selected = [...event.target.files]
    event.target.value = ''
    if (photos.length + selected.length > 5) { setError('Attach up to 5 photos. Remove an existing photo to add another.'); return }
    if ([...photos, ...selected].reduce((total, photo) => total + photo.size, identityDocument?.size || 0) > 10 * 1024 * 1024) { setError('Keep the ID and supporting photos within 10 MB combined.'); return }
    if (selected.some((photo) => !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 5 * 1024 * 1024)) { setError('Choose JPG, PNG or WebP photos, up to 5 MB each.'); return }
    setPhotos((current) => [...current, ...selected]); setError('')
  }
  function selectIdentity(event) {
    const selected = event.target.files[0]
    event.target.value = ''
    if (!selected) return
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(selected.type) || selected.size > 5 * 1024 * 1024) { setError('Choose a PDF, JPG or PNG ID file, up to 5 MB.'); return }
    if (photos.reduce((total, photo) => total + photo.size, selected.size) > 10 * 1024 * 1024) { setError('Keep the ID and supporting photos within 10 MB combined. Remove supporting photos in step 5 if needed.'); return }
    setIdentityDocument(selected); setError('')
  }
  async function submit(event) {
    event.preventDefault()
    if (savingRef.current) return
    if (step === 0 && !consent) return
    if ((step === 1 || step === 6) && !identityDocument) { setStep(1); setError('Upload an ID for verification before continuing.'); return }
    if (step === 5 && form.evidence_link) {
      try { const link = new URL(form.evidence_link); if (link.protocol !== 'https:' || link.hostname !== 'drive.google.com') throw new Error() } catch { setError('Enter an HTTPS Google Drive link (drive.google.com).'); return }
    }
    if (step < 6) { move(step + 1); return }
    if (!consent) { move(0); return }
    savingRef.current = true; setSaving(true); setError('')
    try {
      const body = new FormData()
      Object.entries(form).forEach(([key, value]) => body.append(key, value.trim()))
      body.append('identity_document', identityDocument)
      body.append('consent', '1'); body.append('submission_key', submissionKey.current)
      photos.forEach((photo) => body.append('photos[]', photo))
      const result = await api('/public/complaints', { method: 'POST', body })
      setSubmitted({ ...result.complaint, notificationEmail: form.email.trim() }); setForm(initialForm()); setPhotos([]); setIdentityDocument(null); setConsent(false); submissionKey.current = createUuid()
    } catch (exception) {
      const invalid = Object.keys(exception.errors || {})[0]?.split('.')[0]
      if (invalid && fieldSteps[invalid] !== undefined) setStep(fieldSteps[invalid])
      setError(exception.message)
    } finally { savingRef.current = false; setSaving(false) }
  }
  return <div className="traces-dashboard sumbong-public">
    <a className="dash-skip" href="#sumbong-main">Skip to e-Sumbong</a>
    <div className="guest-ribbon">TRACES e-Sumbong <span>·</span> File and track a complaint without an account</div>
    <header className="guest-header"><div className="guest-header-inner"><a href="/guest" className="guest-brand"><span className="guest-seal"><img src={seal} alt="City Government of Butuan seal" /></span><span><strong>TRACES <i>/</i> <small>E-SUMBONG</small></strong><span>City Government of Butuan</span></span></a><nav className="guest-nav" aria-label="e-Sumbong navigation"><a href="#file-complaint">File a complaint</a><a href="#track-complaint">Track a complaint</a><a href="/guest">Public guide</a></nav><ThemeToggle /></div></header>
    <main id="sumbong-main" className="sumbong-page">
    <a className="sumbong-back" href="/guest">← Back to public guide</a>
    <header id="file-complaint" className="sumbong-hero"><span className="dash-eyebrow">CTTMD · PUBLIC ASSISTANCE AND COMPLAINTS DESK</span><h1>May concern ka? <em>e-Sumbong mo.</em></h1><p>Tell us what happened. Submit your concern and track progress using your reference number. No account needed.</p></header>
    {submitted ? <section className="sumbong-card sumbong-success"><Icon name="check" /><h2 ref={heading} tabIndex={-1}>Your complaint has been submitted.</h2><p>Save your complete reference number. Open your tracking page to follow the processing stage and review your complaint details. You can bookmark that page and reload it anytime.</p><ComplaintReference reference={submitted.reference} /><p>Status: {complaintStatuses[submitted.status]}</p><p>A confirmation email is queued for <strong>{submitted.notificationEmail}</strong>. Future processing-stage updates will include a link to your tracking page. Please check your inbox and spam folder.</p><div className="sumbong-actions"><a className="dash-button dash-outline" href={complaintTrackingUrl(submitted.reference)}>Open complaint tracking</a><button className="dash-button dash-primary" type="button" onClick={() => { setSubmitted(null); move(0) }}>File another complaint</button></div></section> : <div className="sumbong-layout">
      <aside className="sumbong-progress sumbong-card"><span className="dash-eyebrow">YOUR COMPLAINT</span><h2>A clear path<br />to being heard.</h2><ol><li className={step === 0 ? 'is-active' : 'is-complete'} aria-current={step === 0 ? 'step' : undefined}><span>{step > 0 ? '✓' : '•'}</span><div>Data privacy notice<small>Read and acknowledge</small></div></li>{steps.map((label, index) => <li key={label} className={step === index + 1 ? 'is-active' : step > index + 1 ? 'is-complete' : ''} aria-current={step === index + 1 ? 'step' : undefined}><span>{step > index + 1 ? '✓' : index + 1}</span><div>{label}</div></li>)}</ol><p>Your complaint will be submitted only after you review and confirm it in step 6.</p></aside>
      <section className="sumbong-card sumbong-form-card"><span className="dash-eyebrow">{step === 0 ? 'BEFORE YOU BEGIN' : `STEP ${step} OF 6`}</span><h2 ref={heading} tabIndex={-1}>{step === 0 ? 'Data Privacy Notice' : steps[step - 1]}</h2><form onSubmit={submit}>
        <fieldset disabled={saving} className="sumbong-fieldset">
        {step === 0 && <><p className="sumbong-privacy">{privacyNotice}</p><label className="sumbong-consent"><input type="checkbox" checked={consent} required onChange={(event) => setConsent(event.target.checked)} /><span><strong>Acknowledgement and Consent</strong>{consentNotice}</span></label></>}
        {step === 1 && <><p>Provide the complainant’s personal and contact information. Fields marked * are required.</p><div className="sumbong-grid">{field('first_name', 'First name', { maxLength: 100, autoComplete: 'given-name' })}{field('middle_name', 'Middle name', { optional: true, maxLength: 100, autoComplete: 'additional-name' })}{field('last_name', 'Last name', { maxLength: 100, autoComplete: 'family-name' })}</div>{field('address', 'Address', { autoComplete: 'street-address' })}<div className="sumbong-grid sumbong-grid-two">{field('date_of_birth', 'Date of birth', { type: 'date', max: today, autoComplete: 'bday' })}<label className="sumbong-field">Sex <span aria-hidden="true">*</span><select name="sex" required value={form.sex} onChange={update}><option value="">Select an option</option>{['Female', 'Male', 'Intersex', 'Prefer not to say'].map((sex) => <option key={sex}>{sex}</option>)}</select></label>{field('contact_number', 'Contact no.', { type: 'tel', maxLength: 40, autoComplete: 'tel' })}{field('email', 'Email', { type: 'email', maxLength: 255, autoComplete: 'email' })}</div><section className="sumbong-id-upload" aria-labelledby="id-upload-title"><h3 id="id-upload-title">ID for verification <span aria-hidden="true">*</span></h3><p className="sumbong-hint">Upload a clear photo or scan of an ID showing your name and photo. Authorized PACD personnel will review it to verify your identity. Your ID will not appear in public reference tracking.</p><label className="sumbong-upload"><Icon name="user" /><strong>{identityDocument ? 'Replace uploaded ID' : 'Upload your ID'}</strong><span>PDF, JPG or PNG · One file · Up to 5 MB</span><input type="file" accept="application/pdf,image/jpeg,image/png" required={!identityDocument} onChange={selectIdentity} aria-label="Upload ID for verification" /></label>{identityDocument && <ul className="sumbong-files"><li><span>{identityDocument.name} <small>({(identityDocument.size / 1024 / 1024).toFixed(2)} MB)</small></span><button type="button" onClick={() => { setIdentityDocument(null); setError('') }}>Remove ID</button></li></ul>}</section></>}
        {step === 2 && <><p>Identify the respondent and where and when the incident occurred.</p>{field('respondent_details', 'Respondent details', { placeholder: 'e.g. Traffic enforcer’s name, tricycle plate / body number' })}<div className="sumbong-grid sumbong-grid-two">{field('incident_date', 'Date of incident', { type: 'date', max: today, min: form.date_of_birth })}{field('incident_time', 'Time / approximate time', { maxLength: 100, placeholder: 'e.g. Around 8:30 AM (Philippine time)' })}</div>{field('incident_location', 'Location of incident', { placeholder: 'Street, barangay, landmark or specific location' })}</>}
        {step === 3 && <><p>Describe what happened, who was involved, and any other details that will help us understand your concern.</p><label className="sumbong-field">Description of complaint / narrative <span aria-hidden="true">*</span><textarea name="narrative" rows={12} maxLength={20000} required value={form.narrative} onChange={update} placeholder="Tell us what happened…" /><small>{form.narrative.length.toLocaleString()} / 20,000 characters</small></label></>}
        {step === 4 && <><p>Tell CTTMD-PACD what action or resolution you are requesting.</p><label className="sumbong-field">Relief prayed <span aria-hidden="true">*</span><textarea name="relief_prayed" rows={8} maxLength={10000} required value={form.relief_prayed} onChange={update} placeholder="What would you like to happen to address your concern?" /><small>{form.relief_prayed.length.toLocaleString()} / 10,000 characters</small></label></>}
        {step === 5 && <><p>Share a Google Drive link, upload photos, or use both. Supporting evidence is optional.</p>{field('evidence_link', 'Google Drive link', { type: 'url', optional: true, maxLength: 2048, placeholder: 'https://drive.google.com/…' })}<p className="sumbong-hint">Ensure authorized CTTMD-PACD personnel can access the linked evidence. You can grant access to specific recipients through Google Drive.</p><label className="sumbong-upload"><Icon name="document" /><strong>Upload supporting photos</strong><span>JPG, PNG or WebP · Up to 5 photos · 5 MB per photo · ID and photos: 10 MB combined</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectPhotos} /></label><ul className="sumbong-files">{photos.map((photo, index) => <li key={`${index}-${photo.name}`}><span>{photo.name} <small>({(photo.size / 1024 / 1024).toFixed(2)} MB)</small></span><button type="button" aria-label={`Remove ${photo.name}`} onClick={() => setPhotos((items) => items.filter((_, i) => i !== index))}>Remove</button></li>)}</ul></>}
        {step === 6 && <><p>Check your information and evidence before submitting. Use Edit to make any corrections.</p><ComplaintDetails complaint={form} identityDocument={identityDocument} photos={photos} onEdit={move} /><div className="sumbong-review-consent"><strong>Acknowledgement and Consent</strong><p>{consentNotice}</p><span><Icon name="check" /> Acknowledged before completing this form.</span><button type="button" onClick={() => move(0)}>Review privacy notice</button></div></>}
        </fieldset>
        {error && <p className="sumbong-error" role="alert">{error}</p>}
        <div className="sumbong-actions">{step > 0 ? <button className="dash-button dash-outline" type="button" disabled={saving} onClick={() => move(step - 1)}>Back</button> : <span>Read the notice to continue.</span>}<button className="dash-button dash-primary" type="submit" disabled={saving}>{saving ? 'Submitting complaint…' : step === 6 ? 'Submit complaint' : step === 0 ? 'Acknowledge and continue' : 'Continue'}<Icon name="arrow" /></button></div>
      </form></section>
    </div>}
    <ComplaintTracking key={submitted?.reference || 'tracking'} receipt={submitted} />
  </main><footer className="sumbong-public-footer">City Transportation and Traffic Management Department · CTTMD-PACD</footer></div>
}
