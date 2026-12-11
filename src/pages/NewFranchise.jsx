import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import Dashboard from './Dashboard.jsx'
import { api } from '../lib/auth'
import { createUuid } from '../lib/uuid.js'
import { duplicateUnitIdentifier } from '../lib/unitIdentifiers.js'
import { franchiseRequirements, renewalRequirements } from '../data/applicationRequirements.js'
import './NewFranchise.css'

const defaultSteps = ['Route application', 'Operational units', 'Documents', 'Review']
const permitReasons = { route_modification: 'Route modification', fleet_augmentation: 'Fleet Augmentation', both: 'Both', others: 'Others' }

const blankUnit = (id) => ({ id, mv: '', body: '', plate: '', replacement: { mv: '', body: '', plate: '' } })

export default function NewFranchise({ applicationType = 'new' }) {
  const isNew = applicationType === 'new'
  const isRenewal = applicationType === 'renewal'
  const isSpecialPermit = applicationType === 'special_permit'
  const isSubstitution = applicationType === 'dropping_substitution'
  const requirements = isSubstitution ? [['approvedFranchise', 'Annex E — Original copy of franchise ordinance', 'Upload the original franchise ordinance to be amended.']] : isRenewal ? [...franchiseRequirements, ...renewalRequirements] : isSpecialPermit ? [] : franchiseRequirements
  const steps = isSpecialPermit ? ['Route application', 'Operational units', 'Review'] : isSubstitution ? ['Franchise details', 'Affected units', 'Documents', 'Review'] : defaultSteps
  const reviewStep = steps.length - 1
  const applicationTitle = isSpecialPermit ? 'Special Permit Application' : isSubstitution ? 'Application for Dropping and Substitution' : isRenewal ? 'Application for Renewal of Franchise' : 'Application for New Franchise'
  const [operation, setOperation] = useState('')
  const [reason, setReason] = useState('')
  const [franchiseNumber, setFranchiseNumber] = useState('')
  const [confirmedDroppedUnits, setConfirmedDroppedUnits] = useState([])
  const [step, setStep] = useState(0)
  const [routes, setRoutes] = useState([])
  const [routeError, setRouteError] = useState('')
  const [routesLoaded, setRoutesLoaded] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(null)
  const [submissionKey, setSubmissionKey] = useState(createUuid)
  const uploadCache = useRef(new WeakMap())
  const selectedFiles = useRef({})
  const draftQueue = useRef(Promise.resolve())
  const lastSaved = useRef('')
  const latestSnapshot = useRef(null)
  const [draftReady, setDraftReady] = useState(false)
  const [draftStatus, setDraftStatus] = useState('Loading saved progress…')
  const [draftSaving, setDraftSaving] = useState(false)
  const [draftLoadError, setDraftLoadError] = useState('')
  const [savedSignature, setSavedSignature] = useState('')
  useEffect(() => {
    let active = true
    function loadRoutes() {
      api(isSpecialPermit ? '/special-permit/routes' : isNew ? '/franchise/routes?application_type=new' : '/franchise/routes')
        .then((result) => { if (active) { setRoutes(result.routes); setRouteError('') } })
        .catch((error) => { if (active) setRouteError(error.message) })
        .finally(() => { if (active) setRoutesLoaded(true) })
    }
    loadRoutes()
    window.addEventListener('focus', loadRoutes)
    return () => { active = false; window.removeEventListener('focus', loadRoutes) }
  }, [isSpecialPermit, isNew])
  const availableRoutes = isNew ? routes.filter((item) => item.status === 'inactive') : routes
  const [routeCode, setRouteCode] = useState('')
  const [unitCount, setUnitCount] = useState('1')
  const [unitRecords, setUnits] = useState([blankUnit(1)])
  const units = useMemo(() => unitRecords.map((unit, index) => isSubstitution ? unit : { ...unit, body: !isSpecialPermit && routeCode ? `${routeCode}-${String(index + 1).padStart(3, '0')}` : '' }), [unitRecords, routeCode, isSubstitution, isSpecialPermit])
  const [files, setFiles] = useState({})
  const [notice, setNotice] = useState('')
  const form = useRef(null)
  const heading = useRef(null)
  const route = routes.find((item) => item.code === routeCode)
  const belowNau = !isSubstitution && !isSpecialPermit && route && Number(unitCount) > 0 && Number(unitCount) < route.authorizedUnits
  const requiredDocuments = (isSubstitution ? 0 : 1) + requirements.length + units.length * (isSubstitution ? 3 : isSpecialPermit ? 2 : 1) + (belowNau ? 1 : 0) + (isSpecialPermit ? 2 : 0)
  const currentFiles = Object.entries(files).filter(([key]) => (key !== 'undertaking' || belowNau) && (!isSpecialPermit || key !== 'insurance'))
  const validFileCount = currentFiles.filter(([, value]) => value.length && value.every((file) => file.size > 0 && file.size <= 5 * 1024 * 1024 && /\.(pdf|png|jpe?g)$/i.test(file.name))).length

  const draftSnapshot = useMemo(() => ({ submission_key: submissionKey, step, route_code: routeCode, unit_count: unitCount, franchise_number: franchiseNumber, operation, reason, confirmed_dropped_units: confirmedDroppedUnits, units, files }), [submissionKey, step, routeCode, unitCount, franchiseNumber, operation, reason, confirmedDroppedUnits, units, files])
  useEffect(() => { latestSnapshot.current = draftSnapshot }, [draftSnapshot])
  const hasProgress = Boolean(routeCode || franchiseNumber || operation || reason || step || Object.keys(files).length || units.some((unit) => unit.mv || unit.body || unit.plate || Object.values(unit.replacement).some(Boolean)))
  const unsaved = draftReady && hasProgress && JSON.stringify(draftSnapshot) !== savedSignature
  const visibleDraftStatus = unsaved && !draftSaving && !draftStatus.startsWith('Draft not saved:') ? 'Unsaved changes · saving shortly…' : draftStatus

  useEffect(() => {
    let active = true
    api(`/franchise/drafts/${applicationType}`).then(({ draft }) => {
      if (!active) return
      if (draft) {
        const saved = draft.payload
        const restoredUnits = saved.units.map((unit) => ({ ...unit, mv: unit.mv ?? '', body: unit.body ?? '', plate: unit.plate ?? '', replacement: { mv: unit.replacement?.mv ?? '', body: unit.replacement?.body ?? '', plate: unit.replacement?.plate ?? '' } }))
        setSubmissionKey(draft.id)
        setRouteCode(saved.route_code || ''); setUnitCount(saved.unit_count || '1'); setFranchiseNumber(saved.franchise_number || '')
        setOperation(saved.operation || ''); setReason(saved.reason || '')
        setUnits(restoredUnits); setConfirmedDroppedUnits(saved.confirmed_dropped_units || []); setFiles(isSpecialPermit ? Object.fromEntries(Object.entries(saved.files || {}).filter(([key]) => ['applicationLetter', 'operationalList', 'vehicleInspection'].includes(key) || /^(orcr|insurance)-\d+$/.test(key))) : saved.files || {}); setStep(Math.min(saved.step, reviewStep))
        setDraftStatus('Saved draft restored. Continue where you left off.')
      } else setDraftStatus('Your progress saves automatically as you work.')
      setDraftReady(true)
    }).catch((error) => { if (active) { setDraftLoadError(error.message); setDraftStatus('Unable to load your saved progress.') } })
    return () => { active = false }
  }, [applicationType, isSpecialPermit, reviewStep])

  async function stageFile(file, key) {
    if (file.id) return file.id
    let cached = uploadCache.current.get(file)
    if (!cached) { cached = new Map(); uploadCache.current.set(file, cached) }
    if (cached.has(key)) return cached.get(key)
    const result = await api(`/franchise/uploads?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Document-Name': encodeURIComponent(file.name) }, body: file })
    cached.set(key, result.document.id)
    return result.document.id
  }

  function filesFor(name) { return selectedFiles.current[name] ?? files[name] ?? [] }

  function saveDraft(manual = false) {
    const snapshot = latestSnapshot.current
    const fingerprint = JSON.stringify(snapshot)
    if (!draftReady || submitted || (!manual && fingerprint === lastSaved.current)) return Promise.resolve()
    const sources = Object.fromEntries(Object.keys(snapshot.files).map((slot) => [slot, selectedFiles.current[slot] ?? snapshot.files[slot]]))
    setDraftSaving(true); setDraftStatus('Saving draft and documents…')
    const task = draftQueue.current.catch(() => {}).then(async () => {
      const uploads = {}
      for (const [slot, attachments] of Object.entries(sources)) {
        uploads[slot] = []
        for (const file of attachments) {
          if (!file.size || file.size > 5 * 1024 * 1024 || !/\.(pdf|png|jpe?g)$/i.test(file.name)) throw new Error('Choose valid documents up to 5 MB before saving your draft.')
          uploads[slot].push(await stageFile(file, slot.replace(/-\d+$/, '')))
        }
      }
      const { files: _files, ...payload } = snapshot
      const result = await api(`/franchise/drafts/${applicationType}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, uploads }) })
      lastSaved.current = fingerprint
      setSavedSignature(fingerprint)
      setDraftStatus(`Draft saved at ${new Date(result.saved_at).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}. You can leave and continue later.`)
    }).catch((error) => { setDraftStatus(`Draft not saved: ${error.message}`); throw error }).finally(() => { if (draftQueue.current === task) setDraftSaving(false) })
    draftQueue.current = task
    return task
  }

  const autoSaveDraft = useEffectEvent(() => { saveDraft().catch(() => {}) })
  useEffect(() => {
    if (!draftReady || submitting || submitted || !hasProgress) return
    const timer = setTimeout(() => autoSaveDraft(), 1200)
    return () => clearTimeout(timer)
  }, [draftReady, draftSnapshot, hasProgress, submitting, submitted])

  useEffect(() => {
    const warnIfUnsaved = (event) => {
      if (draftReady && !submitted && lastSaved.current !== JSON.stringify(latestSnapshot.current) && (draftSaving || latestSnapshot.current.route_code || latestSnapshot.current.files && Object.keys(latestSnapshot.current.files).length)) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', warnIfUnsaved)
    return () => window.removeEventListener('beforeunload', warnIfUnsaved)
  }, [draftReady, draftSaving, submitted])

  function goTo(next) {
    setStep(next)
    setNotice('')
    requestAnimationFrame(() => {
      heading.current.focus({ preventScroll: true })
      heading.current.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
  }

  function checkSection(index) {
    if (index === 0 && isNew && (!route || route.status !== 'inactive')) { setStep(0); setNotice('Select an inactive route for your new franchise application. Active routes already have franchise privileges.'); return false }
    if (index === 0 && isSpecialPermit) {
      if (route && route.status !== 'active') { setNotice('Select an active route for your special permit.'); return false }
      if (operation === 'others' && !reason.trim()) { setNotice('State your reason for applying before continuing.'); return false }
    }
    const section = form.current.querySelector(`[data-step="${index}"]`)
    const inputs = [...section.querySelectorAll('input, select, textarea')]
    const invalid = inputs.find((input) => !input.checkValidity())
    if (invalid) {
      if (step !== index) setStep(index)
      requestAnimationFrame(() => invalid.reportValidity())
      return false
    }
    if (index === 1 && isSubstitution && units.some((unit) => !confirmedDroppedUnits.includes(unit.id))) {
      setNotice('Complete and confirm each unit to be dropped before encoding its substitute.'); return false
    }
    if (index === 1 && isSubstitution && units.length > route.authorizedUnits) { setNotice(`This route allows up to ${route.authorizedUnits} unit pairs. Remove the extra pairs to continue.`); return false }
    if (index === 1) {
      const duplicate = duplicateUnitIdentifier(units, applicationType)
      if (duplicate) {
        const label = { mv: 'MV file number', body: 'body number', plate: 'plate number' }[duplicate]
        setNotice(`Each unit must have a unique ${label}. Check the repeated ${label} before continuing.`)
        return false
      }
    }
    if (index === 1 && isSubstitution) {
      for (const key of ['mv', 'body', 'plate']) {
        if (new Set(units.map((unit) => unit.replacement[key].trim().toUpperCase())).size !== units.length) { setNotice('Each replacement unit must have unique identifiers.'); return false }
      }
    }
    return true
  }

  function nextStep() {
    if (!checkSection(step)) return
    if (step === 0 && !isSubstitution) {
      const count = Number(unitCount)
      setUnits((current) => Array.from({ length: count }, (_, index) => current[index] || blankUnit(index + 1)))
      setFiles((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(/^(orcr|insurance|vehicleInspection)-/.test(key)) || Number(key.split('-')[1]) <= count)))
    }
    goTo(step + 1)
  }

  async function submitApplication(event) {
    event.preventDefault()
    if (submitting || submitted) return
    if (step < reviewStep) { nextStep(); return }
    for (let index = 0; index < reviewStep; index++) if (!checkSection(index)) return
    const sources = []
    const documentKeys = [...(isSubstitution ? [] : ['operationalList']), ...requirements.map(([key]) => key), ...(belowNau ? ['undertaking'] : []), ...(isSpecialPermit ? ['applicationLetter', 'vehicleInspection'] : [])]
    for (const key of documentKeys) {
      for (const file of filesFor(key)) sources.push({ key, file })
    }
    for (const [index, unit] of units.entries()) for (const key of isSubstitution ? ['orcr', 'insurance', 'vehicleInspection'] : isSpecialPermit ? ['orcr', 'insurance'] : ['orcr']) sources.push({ key, file: filesFor(`${key}-${unit.id}`)[0], unitIndex: index })
    setSubmitting(true)
    try {
      await draftQueue.current.catch(() => {})
      const payload = { application_type: applicationType, ...(isSpecialPermit ? { operation, ...(operation === 'others' ? { reason: reason.trim() } : {}) } : {}), ...(isSubstitution ? { franchise_number: franchiseNumber.trim() } : {}), submission_key: submissionKey, route_code: routeCode, unit_count: Number(unitCount), units: units.map(({ mv, body, plate, replacement }) => ({ mv: mv.trim(), ...(!isSpecialPermit ? { body: body.trim() } : {}), plate: plate.trim(), ...(isSubstitution ? { replacement: Object.fromEntries(Object.entries(replacement).map(([key, value]) => [key, value.trim()])) } : {}) })), documents: {} }
      for (const [index, source] of sources.entries()) {
        setNotice(`Uploading document ${index + 1} of ${sources.length}… Keep this page open.`)
        const id = await stageFile(source.file, source.key)
        if (source.unitIndex !== undefined) payload.units[source.unitIndex][source.key] = id
        else { payload.documents[source.key] ||= []; payload.documents[source.key].push(id) }
      }
      setNotice('Saving your application…')
      const result = await api('/franchise/applications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      setSubmitted(result.application)
      setNotice('')
    } catch (error) {
      if (error.errors?.documents) uploadCache.current = new WeakMap()
      setNotice(`${error.message} Your application has not been submitted. Your entries are still here; you can try again.`)
    } finally { setSubmitting(false) }
  }

  function upload(name, label, { hint, multiple = false, required = true, disabled = false } = {}) {
    return (
      <div className="nf-upload">
        <label htmlFor={name}>{label}{required && <span className="nf-required"> *</span>}</label>
        {hint && <p>{hint}</p>}
        <input id={name} name={name} type="file" accept=".pdf,.jpg,.jpeg,.png" required={required && !files[name]?.length} disabled={disabled} multiple={multiple}
          onChange={(event) => {
            const selected = Array.from(event.target.files || [])
            const invalid = selected.some((file) => !/\.(pdf|jpe?g|png)$/i.test(file.name) || (file.type && !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) || file.size === 0 || file.size > 5 * 1024 * 1024)
            event.target.setCustomValidity(invalid ? 'Choose a non-empty PDF, JPG, or PNG file up to 5 MB each.' : '')
            selectedFiles.current[name] = selected
            setFiles((current) => ({ ...current, [name]: selected.map((file) => ({ name: file.name, size: file.size })) }))
            if (invalid) event.target.reportValidity()
            setNotice('')
          }}
        />
        {files[name]?.length > 0 && <ul className="nf-file-list">{files[name].map((file, index) => <li key={`${file.name}-${index}`}>{file.name} <span>({(file.size / 1024 / 1024).toFixed(2)} MB)</span></li>)}</ul>}
        <small>PDF, JPG or PNG · Up to 5 MB per file{multiple ? ' · Multiple files accepted' : ''}</small>
        <p className="nf-photo-hint">On your phone, choose a photo or use your camera. Keep the whole document in frame and make sure the text is clear.</p>
      </div>
    )
  }

  if (submitted) return <Dashboard title="Application submitted"><main id="dashboard-main" className="nf-page"><section className="nf-submission-success"><span className="nf-success-icon">✓</span><span className="dash-eyebrow">APPLICATION RECEIVED</span><h1>Your application is submitted.</h1><p>Reference <strong>{submitted.reference}</strong></p><p>Your route, {submitted.unit_count} unit records, and supporting documents have been saved. CTTMD can now review your application.</p><a className="dash-button dash-primary" href="/dashboard#my-activity">View my applications →</a></section></main></Dashboard>

  return (
    <Dashboard title={applicationTitle}>
      <main id="dashboard-main" className="nf-page">
        <a className="nf-back" href="/dashboard">← Back to dashboard</a>
        <div className="nf-page-heading"><div><span className="dash-eyebrow">{isSpecialPermit ? 'SPECIAL PERMIT SERVICES' : 'FRANCHISE SERVICES'}</span><h1>{isSpecialPermit ? 'Special Permit Application' : isSubstitution ? 'Dropping and substitution' : isRenewal ? 'Renewal of franchise' : 'New tricycle-for-hire franchise'}</h1><p>{isSpecialPermit ? 'Select your permit route, state the reason, and prepare your units and supporting documents.' : isSubstitution ? 'Encode each unit to be dropped and its substitute, then upload the required documents.' : isRenewal ? 'Complete the New Franchise requirements and the additional renewal documents.' : 'Prepare your route, operational units, and supporting documents.'}</p></div><span className="nf-draft-badge">New application</span></div>
        <div className="nf-draft-toolbar"><div><strong>Application draft</strong><p role="status">{visibleDraftStatus}</p>{draftLoadError && <button type="button" onClick={() => window.location.reload()}>Retry loading draft</button>}</div><button type="button" className="dash-button dash-outline" disabled={!draftReady || draftSaving || submitting} onClick={() => saveDraft(true).catch(() => {})}>{draftSaving ? 'Saving draft…' : 'Save as draft'}</button></div>
        <ol className="nf-stepper" style={{ '--nf-step-count': steps.length }} aria-label="Application progress">{steps.map((label, index) => <li key={label} className={index === step ? 'is-current' : index < step ? 'is-complete' : ''} aria-current={index === step ? 'step' : undefined}><span>{index < step ? '✓' : String(index + 1).padStart(2, '0')}</span><strong>{label}</strong></li>)}</ol>
        <div className="nf-layout">
          <form ref={form} className="nf-form" noValidate onSubmit={submitApplication}>
            <fieldset className="nf-editable-fields" disabled={submitting || !draftReady}>
            <div className="nf-card-header"><span className="dash-eyebrow">STEP {step + 1} OF {steps.length}</span><h2 ref={heading} tabIndex={-1}>{steps[step]}</h2><p>{step === reviewStep ? 'Check your details before submission.' : [isSpecialPermit ? 'Select a special permit route, enter the number of units, and choose your reason for application.' : isSubstitution ? 'Select the route code, confirm its route name, and enter the Franchise Ordinance No.' : 'Select a route from the approved TRP list provided and specify your proposed unit count.', isSubstitution ? 'Encode the unit to be dropped, continue to its substitute, then attach that substitute unit’s OR/CR and insurance.' : isSpecialPermit ? 'Attach OR/CR and insurance for each unit, and one Certificate of Roadworthiness covering all units.' : 'Encode each unit and attach its corresponding OR/CR.', 'Complete the documentary requirements for your application.', 'Check your details before submission.'][step]}</p></div>

            <section data-step="0" hidden={step !== 0} className="nf-section">
              {routeError && <p className="nf-notice" role="alert">{routeError} <button type="button" onClick={() => window.location.reload()}>Reload routes</button></p>}
              <label htmlFor="routeCode">{isSubstitution ? 'Route Code' : 'Route to be applied'} <span className="nf-required">*</span></label>
              <select id="routeCode" name="routeCode" required value={isNew && !availableRoutes.some((item) => item.code === routeCode) ? '' : routeCode} onChange={(event) => { setRouteCode(event.target.value); setNotice('') }}>
                <option value="">{!routesLoaded ? 'Loading approved routes…' : isNew ? (availableRoutes.length ? 'Select an inactive TRP route' : 'No inactive routes are currently available') : isSpecialPermit ? 'Select a special permit route' : 'Select an approved TRP route'}</option>
                {[['B', 'Blue Zones'], ['G', 'Green Zones'], ['R', 'Red Zones'], ['Y', 'Yellow Zones']].map(([group, label]) => <optgroup key={group} label={label}>{availableRoutes.filter((item) => item.code.startsWith(group)).map((item) => <option key={item.code} value={item.code} disabled={isSpecialPermit && item.status !== 'active'}>{isSubstitution ? item.code : `${item.code} — ${item.name}`}</option>)}</optgroup>)}
              </select>
              {isNew && <p className="nf-route-note">Only inactive routes are available for new Tricycle-for-Hire franchise applications. Active routes already have franchise privileges.</p>}
              {isNew && routesLoaded && routeCode && !availableRoutes.some((item) => item.code === routeCode) && <p className="nf-notice" role="alert">Your saved route is no longer available. Select an inactive route to continue.</p>}
              {isSpecialPermit && <div className="nf-permit-reason">
                <p className="nf-route-note">Routes marked dissolved are listed for reference and cannot be selected for a new special permit.</p>
                <label htmlFor="permit-operation">Reason for application <span className="nf-required">*</span></label>
                <select id="permit-operation" required value={operation} onChange={(event) => { setOperation(event.target.value); setNotice('') }}>
                  <option value="">Select a reason</option>
                  {Object.entries(permitReasons).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {operation === 'others' && <div className="nf-permit-other"><label htmlFor="permit-reason">State your reason <span className="nf-required">*</span></label><textarea id="permit-reason" required maxLength={5000} rows={4} value={reason} onChange={(event) => { setReason(event.target.value); setNotice('') }} /></div>}
              </div>}
              {isSubstitution ? <div className="nf-request-details"><label htmlFor="route-name">Route Name</label><input id="route-name" value={route?.name || ''} readOnly placeholder="Select a route code to display its name" /><label htmlFor="franchise-number">Franchise Ordinance No. <span className="nf-required">*</span></label><input id="franchise-number" required maxLength={100} pattern=".*\S.*" value={franchiseNumber} onChange={(event) => setFranchiseNumber(event.target.value)} /></div> : <>
              {route && <div className="nf-route-detail"><span className="nf-route-code">{route.code}</span><div><small>ROUTE NAME</small><h3>{route.name}</h3></div><div className="nf-nau"><strong>{route.authorizedUnits ?? 'N/A'}</strong><span>authorized units</span></div></div>}
              </>}
              {!isSubstitution && <>
              <div className="nf-count-field"><label htmlFor="unitCount">{isSubstitution ? 'Number of affected units' : 'Number of units to apply'} <span className="nf-required">*</span></label><input id="unitCount" name="unitCount" type="number" min="1" max={route?.authorizedUnits} step="1" required value={unitCount} onChange={(event) => { setUnitCount(event.target.value); setNotice('') }} /><p>Enter a whole number{route ? ` from 1 to ${route.authorizedUnits}` : ''}. This must match the number of units you encode in the next step.</p></div>
              </>}
              {belowNau && <div className="nf-undertaking"><h3>NAU undertaking required</h3><p>You are applying for {unitCount} of the {route.authorizedUnits} authorized units. Attach an affidavit of undertaking for NAU because your proposed count is below the approved TRP allocation.</p></div>}
              <div hidden={!belowNau}>{upload('undertaking', 'Affidavit of undertaking for NAU', { required: Boolean(belowNau), disabled: !belowNau })}</div>
              {isSpecialPermit && upload('applicationLetter', 'Letter of Intent or Application Letter', { hint: 'Attach your letter supporting this special permit application.' })}
            </section>

            <section data-step="1" hidden={step !== 1} className="nf-section">
              {isSubstitution ? <>
                <div className="nf-unit-heading"><h3>Units to be dropped and substituted</h3><span>{units.length} {units.length === 1 ? 'pair' : 'pairs'}</span></div>
                {units.map((unit, index) => <fieldset className="nf-unit" key={unit.id}><legend>Unit pair {String(index + 1).padStart(2, '0')}</legend>
                  <fieldset className="nf-dropped-fields" data-dropped-unit={unit.id}><h3 className="nf-workflow-heading"><span>01</span> Unit to be dropped</h3><div className="nf-unit-grid">{[['body', 'Body number of unit to be dropped'], ['mv', 'MV file number'], ['plate', 'Plate number']].map(([key, label]) => <div key={key}><label htmlFor={`dropped-${unit.id}-${key}`}>{label} <span className="nf-required">*</span></label><input id={`dropped-${unit.id}-${key}`} required maxLength={100} pattern=".*\S.*" readOnly={confirmedDroppedUnits.includes(unit.id)} value={unit[key]} onChange={(event) => setUnits((current) => current.map((record) => record.id === unit.id ? { ...record, [key]: event.target.value, ...(key === 'body' ? { replacement: { ...record.replacement, body: event.target.value } } : {}) } : record))} /></div>)}</div></fieldset>
                  {confirmedDroppedUnits.includes(unit.id) ? <><div className="nf-pair-confirmed"><span>✓ Unit to be dropped encoded · Body {unit.body}</span><button type="button" onClick={() => setConfirmedDroppedUnits((current) => current.filter((id) => id !== unit.id))}>Edit dropped unit</button></div><h3 className="nf-workflow-heading"><span>02</span> Unit to be substituted</h3><div className="nf-unit-grid">{[['body', 'Body number of unit to be substituted'], ['mv', 'MV file number'], ['plate', 'Plate number']].map(([key, label]) => <div key={key}><label htmlFor={`substitute-${unit.id}-${key}`}>{label} <span className="nf-required">*</span></label><input id={`substitute-${unit.id}-${key}`} required maxLength={100} pattern=".*\S.*" value={unit.replacement[key]} onChange={(event) => setUnits((current) => current.map((record) => record.id === unit.id ? { ...record, replacement: { ...record.replacement, [key]: event.target.value } } : record))} /></div>)}</div></> : <button type="button" className="dash-button dash-outline" onClick={() => {
                    const section = form.current.querySelector(`[data-dropped-unit="${unit.id}"]`)
                    const invalid = [...section.querySelectorAll('input')].find((input) => !input.checkValidity())
                    if (invalid) { invalid.reportValidity(); return }
                    setUnits((current) => current.map((record) => record.id === unit.id ? { ...record, replacement: { ...record.replacement, body: record.body } } : record))
                    setConfirmedDroppedUnits((current) => [...current, unit.id]); setNotice('')
                    requestAnimationFrame(() => form.current.querySelector(`#substitute-${unit.id}-mv`)?.focus())
                  }}>Continue to substitute unit →</button>}
                  <fieldset className="nf-unit-attachments" hidden={!confirmedDroppedUnits.includes(unit.id)} disabled={!confirmedDroppedUnits.includes(unit.id)}><legend>Substitute unit attachments</legend>{upload(`orcr-${unit.id}`, 'Upload OR/CR', { hint: 'Original receipt and certificate of registration of the unit to be substituted.' })}{upload(`insurance-${unit.id}`, 'Upload insurance', { hint: 'Insurance covering the substitute unit, driver, and passengers.' })}</fieldset>
                  {units.length > 1 && <button type="button" className="nf-remove-pair" onClick={() => { setUnits((current) => current.filter((record) => record.id !== unit.id)); setUnitCount(String(units.length - 1)); setConfirmedDroppedUnits((current) => current.filter((id) => id !== unit.id)); setFiles((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !['orcr', 'insurance', 'vehicleInspection'].some((type) => key === `${type}-${unit.id}`)))) }}>Remove this pair</button>}
                </fieldset>)}
                <button type="button" className="dash-button dash-outline" disabled={units.length >= (route?.authorizedUnits || 0)} onClick={() => { setUnits((current) => [...current, blankUnit(Math.max(...current.map((unit) => unit.id)) + 1)]); setUnitCount(String(units.length + 1)) }}>+ Add another unit pair</button>
              </> : <>
              {upload('operationalList', 'List of operational units', { hint: 'Attach the list covering all units encoded below.' })}
              <div className="nf-unit-heading"><h3>Unit records</h3><span>{units.length} {units.length === 1 ? 'unit' : 'units'}</span></div>
              {units.map((unit, index) => <fieldset className="nf-unit" key={unit.id}><legend>{isSpecialPermit ? `Unit ${index + 1}` : unit.body}</legend><div className={`nf-unit-grid${isSpecialPermit ? " nf-permit-unit-grid" : ""}`}>{[['mv', 'MV file number'], ['body', 'Assigned unit number (automatic)'], ['plate', 'Plate number']].filter(([key]) => !isSpecialPermit || key !== 'body').map(([key, label]) => <div key={key}><label htmlFor={`unit-${unit.id}-${key}`}>{label} {key !== 'body' && <span className="nf-required">*</span>}</label><input id={`unit-${unit.id}-${key}`} name={`unit-${unit.id}-${key}`} required={key !== 'body'} readOnly={key === 'body'} pattern=".*\S.*" value={unit[key]} onChange={(event) => { setUnits((current) => current.map((record) => record.id === unit.id ? { ...record, [key]: event.target.value } : record)); setNotice('') }} /></div>)}</div>{upload(`orcr-${unit.id}`, `OR/CR for ${isSpecialPermit ? `unit ${index + 1}` : unit.body}`, { hint: 'Attach the OR/CR matching this unit.' })}{isSpecialPermit && upload(`insurance-${unit.id}`, `Insurance for unit ${index + 1}`, { hint: 'Attach the insurance covering this unit.' })}</fieldset>)}
              {isSpecialPermit && upload('vehicleInspection', 'Certificate of Roadworthiness — all units', { hint: 'Upload one certificate covering all units in this application.' })}
              </>}
            </section>

            {!isSpecialPermit && <section data-step="2" hidden={step !== 2} className="nf-section">
              {isSubstitution && units.map((unit, index) => <fieldset className="nf-unit" key={unit.id}><legend>Substitute unit {index + 1} · Body {unit.replacement.body}</legend>{upload(`vehicleInspection-${unit.id}`, 'Road worthiness of unit to be substituted', { hint: 'Upload the certificate issued by CTTMD–RTCD (Technical Compliance Section).' })}</fieldset>)}
              <div className="nf-verified"><span>✓</span><div><h3>Account verification documents</h3><p>Your representative’s valid ID and cooperative registration / accreditation are held with your approved account. The administrator can review them alongside this application.</p></div></div>
              <div className="nf-requirements">{(isRenewal ? franchiseRequirements : requirements).map(([key, label, hint], index) => <div key={key} className="nf-requirement"><span className="nf-requirement-number">{String(index + 1).padStart(2, '0')}</span>{upload(key, label, { hint, multiple: key === 'financial' })}</div>)}</div>
              {isRenewal && <section className="nf-renewal-requirements" aria-labelledby="renewal-requirements-heading"><span className="dash-eyebrow">RENEWAL · ADDITIONAL UPLOADS</span><h3 id="renewal-requirements-heading">Additional requirements for renewal</h3><p>Submit these four documents in addition to the standard franchise requirements above.</p><div className="nf-requirements">{renewalRequirements.map(([key, label, hint], index) => <div key={key} className="nf-requirement"><span className="nf-requirement-number">{String(index + 1).padStart(2, '0')}</span>{upload(key, label, { hint })}</div>)}</div></section>}
            </section>}

            <section hidden={step !== reviewStep} className="nf-section">
              <div className="nf-review-title"><h3>Route &amp; units</h3><button type="button" onClick={() => goTo(0)}>Edit route</button></div>
              <dl className="nf-review-details"><dt>Route applied</dt><dd>{route?.code} — {route?.name}</dd>{!isSubstitution && <><dt>Authorized units{!isSpecialPermit && ' (TRP)'}</dt><dd>{route?.authorizedUnits}</dd></>}<dt>Units in this application</dt><dd>{unitCount}</dd>{isSubstitution ? <><dt>Application</dt><dd>Dropping and Substitution</dd><dt>Franchise Ordinance No.</dt><dd>{franchiseNumber}</dd></> : isSpecialPermit ? <><dt>Reason for application</dt><dd>{permitReasons[operation]}{operation === 'others' && <p>{reason}</p>}</dd></> : <><dt>NAU undertaking</dt><dd>{belowNau ? files.undertaking?.map((file) => file.name).join(', ') : 'Not required — full authorized allocation'}</dd></>}</dl>
              <div className="nf-review-title"><h3>Operational units</h3><button type="button" onClick={() => goTo(1)}>Edit units</button></div>
              <div className="nf-table-scroll"><table><thead><tr><th>{isSubstitution ? 'Unit to be dropped' : 'Unit'}</th><th>MV file</th>{isSubstitution && <th>Body no.</th>}<th>Plate no.</th><th>{isSubstitution ? 'Substitute unit documents' : isSpecialPermit ? 'OR/CR & insurance' : 'OR/CR'}</th></tr></thead><tbody>{units.map((unit, index) => <tr key={unit.id}><td>{isSpecialPermit ? `Unit ${index + 1}` : isSubstitution ? unit.id : unit.body}</td><td>{unit.mv}</td>{isSubstitution && <td>{unit.body}</td>}<td>{unit.plate}{isSubstitution && <small className="nf-replacement-summary">Unit to be substituted: MV {unit.replacement.mv} · Body {unit.replacement.body} · Plate {unit.replacement.plate}</small>}</td><td>{files[`orcr-${unit.id}`]?.[0]?.name}{isSpecialPermit && <small className="nf-replacement-summary">Insurance: {files[`insurance-${unit.id}`]?.[0]?.name}</small>}{isSubstitution && <small className="nf-replacement-summary">Insurance: {files[`insurance-${unit.id}`]?.[0]?.name}<br />Road worthiness: {files[`vehicleInspection-${unit.id}`]?.[0]?.name}</small>}</td></tr>)}</tbody></table></div>
              <div className="nf-review-title"><h3>Supporting documents</h3>{isSpecialPermit ? <div><button type="button" onClick={() => goTo(0)}>Edit letter</button><button type="button" onClick={() => goTo(1)}>Edit certificate</button></div> : <button type="button" onClick={() => goTo(2)}>Edit documents</button>}</div>
              <ul className="nf-review-files">{[...(isSpecialPermit ? [['applicationLetter', 'Letter of Intent or Application Letter'], ['vehicleInspection', 'Certificate of Roadworthiness — all units']] : []), ...(isSubstitution ? [] : [['operationalList', 'List of operational units']]), ...requirements].map(([key, label]) => <li key={key}><strong>{label}</strong><span>{files[key]?.map((file) => file.name).join(', ') || 'Not attached'}</span></li>)}</ul>
            </section>

            </fieldset>
            {notice && <p className="nf-notice" role="status">{notice}</p>}
            <div className="nf-form-actions"><span>Step {step + 1} of {steps.length}</span><div>{step > 0 && <button type="button" className="dash-button dash-outline" disabled={submitting} onClick={() => goTo(step - 1)}>← Back</button>}<button type="submit" className="dash-button dash-primary" disabled={submitting || !routes.length || !draftReady || draftSaving}>{submitting ? 'Submitting…' : step === reviewStep ? 'Submit application' : step === reviewStep - 1 ? 'Review application' : 'Continue'} <span aria-hidden="true">→</span></button></div></div>
          </form>

          <aside className="nf-sidebar"><div className="nf-summary"><span className="dash-eyebrow">YOUR APPLICATION</span><h2>A clear route forward.</h2><p>{applicationTitle}</p><dl><dt>Route</dt><dd>{route?.code || 'Not selected'}</dd>{!isSubstitution && <><dt>Authorized units</dt><dd>{route?.authorizedUnits ?? '—'}</dd></>}<dt>{isSubstitution ? 'Unit pairs' : 'Proposed units'}</dt><dd>{unitCount || '—'}</dd><dt>Document groups attached</dt><dd>{validFileCount} / {requiredDocuments}</dd></dl><div className="nf-progress" role="progressbar" aria-label="Application steps completed" aria-valuemin="0" aria-valuemax={steps.length} aria-valuenow={step}><span style={{ width: `${step / steps.length * 100}%` }} /></div><small>{step} of {steps.length} steps completed</small></div><div className="nf-help"><h3>Before you continue</h3><p>Keep your unit records and supporting documents ready. Fields marked <span className="nf-required">*</span> are required.</p><p>Your progress and documents save automatically. Use Save as draft before leaving, then continue from My activity. Submit the final review when you are ready for CTTMD to review your application.</p><a href="mailto:cttmd@butuan.gov.ph">Need help? Contact CTTMD ↗</a></div></aside>
        </div>
      </main>
    </Dashboard>
  )
}
