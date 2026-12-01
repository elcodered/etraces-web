import { useState } from 'react'
import { api, useAuth } from '../lib/auth'
import { currentReviewEntry, reviewState, reviewOutcomes, decisionLabels, recommendationLabels, reviewRoles } from '../lib/applicationReview.js'
import './ApplicationReview.css'

const dateLabel = (at) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at))
const eventLabel = (entry) => entry.type === 'recommendation' ? recommendationLabels[entry.outcome] : entry.type === 'decision' ? `Final decision: ${decisionLabels[entry.outcome]}` : entry.type === 'route' ? `Corrections sent to ${entry.target === 'cooperative' ? 'cooperative / corporation' : 'evaluator'}` : 'Compliance submitted'

export default function ApplicationReview({ application, onSaved, client = false }) {
  const user = useAuth()
  const state = reviewState(application)
  const role = user.review_role || ((user.access_role || user.role) === 'admin' ? 'review_head' : null)
  const recommendation = currentReviewEntry(state, 'recommendation')
  const decision = currentReviewEntry(state, 'decision')
  const latestDecision = state.history.findLast((entry) => entry.type === 'decision')
  const correction = state.correction
  const closed = ['Approved', 'Rejected'].includes(application.status)
  const endorsed = !['new', 'special_permit'].includes(application.application_type) || ['endorsed', 'preparing_authority', 'department_approval', 'awaiting_receipt', 'verified', 'completed', 'complied'].includes(application.processing?.stage)
  const awaitingDispatch = correction?.status === 'awaiting_dispatch'
  const action = client ? correction?.status === 'with_cooperative' ? 'compliance' : null
    : role === 'review_head' && awaitingDispatch ? 'route'
    : role === 'review_head' && !closed && application.status !== 'Needs changes' && !decision && endorsed && !['with_cooperative', 'awaiting_dispatch'].includes(correction?.status) ? 'recommendation'
    : role === 'department_head' && recommendation && !decision && !closed ? 'decision' : null
  const [outcome, setOutcome] = useState('approved')
  const [target, setTarget] = useState('evaluator')
  const [documents, setDocuments] = useState([])
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const approvalNeedsPreparation = action === 'decision' && outcome === 'approved' && ['new', 'special_permit'].includes(application.application_type) && !['preparing_authority', 'department_approval', 'awaiting_receipt', 'verified', 'completed', 'complied'].includes(application.processing?.stage)
  const outstandingDocuments = application.documents.some((doc) => doc.review_status === 'nc')
  async function submit(event) {
    event.preventDefault()
    if (!action || busy || !reason.trim()) return
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await api(client ? `/franchise/applications/${encodeURIComponent(application.id)}/compliance` : `/admin/applications/${application.apiId}/review-workflow`, {
        method: client ? 'POST' : 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(client ? { version: state.version, reason: reason.trim() } : { version: state.version, action, reason: reason.trim(), ...(['recommendation', 'decision'].includes(action) ? { outcome } : {}), ...(action === 'route' ? { target, documents: target === 'cooperative' ? documents : [] } : {}) }),
      })
      onSaved(result.application); setReason(''); setDocuments([]); setMessage(result.message)
    } catch (failure) { setError(failure.message) } finally { setBusy(false) }
  }
  return <section className="application-review-workflow" aria-label="Application recommendations and final decision">
    <h3>{client ? 'Decision and corrections' : 'Application review'}</h3>
    {latestDecision ? <div className={`review-final review-final-${latestDecision.outcome}`}><strong>Department Head decision: {decisionLabels[latestDecision.outcome]}</strong><p>{latestDecision.reason}</p><small>{latestDecision.actor} · {dateLabel(latestDecision.at)} · Round {latestDecision.round}</small></div> : <p>No Department Head decision has been recorded. The Section / Division Head recommends; the Department Head makes the final decision.</p>}
    {recommendation && <div className="review-recommendation"><strong>Section / Division Head: {recommendationLabels[recommendation.outcome]}</strong><p>{recommendation.reason}</p><small>{recommendation.actor} · {dateLabel(recommendation.at)}</small></div>}
    {correction && correction.status !== 'resolved' && <div className="review-correction"><h4>{awaitingDispatch ? 'Awaiting correction routing' : correction.status === 'with_cooperative' ? 'Corrections for the cooperative / corporation' : correction.status === 'evaluated' ? 'Re-evaluation completed; awaiting recommendation' : 'Returned to evaluation'}</h4><p>{correction.reason}</p>{correction.instructions && <p><strong>Instructions:</strong> {correction.instructions}</p>}{awaitingDispatch && <p>The Section / Division Head will send these corrections to the evaluator or cooperative / corporation.</p>}{correction.response && <p><strong>Compliance response:</strong> {correction.response}</p>}</div>}
    {!client && role === 'review_head' && !closed && !endorsed && <p>The evaluator must endorse the application before you record a recommendation.</p>}
    {!client && role === 'department_head' && !recommendation && !closed && <p>Waiting for the combined Section / Division Head recommendation.</p>}
    {action && <form onSubmit={submit} className="review-workflow-form"><fieldset disabled={busy}><legend>{action === 'recommendation' ? recommendation ? 'Revise recommendation' : 'Record recommendation' : action === 'decision' ? 'Department Head final decision' : action === 'route' ? 'Route the required corrections' : 'Submit compliance'}</legend>
      {['recommendation', 'decision'].includes(action) && <label>{action === 'recommendation' ? 'Recommended decision' : 'Final decision'}<select value={outcome} onChange={(event) => setOutcome(event.target.value)}>{Object.entries(action === 'recommendation' ? recommendationLabels : reviewOutcomes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
      {action === 'recommendation' && <p>Recommendations remain in the history. They take effect only after the Department Head’s final decision.</p>}
      {action === 'route' && <><label>Send corrections to<select value={target} onChange={(event) => setTarget(event.target.value)}><option value="evaluator">Evaluator</option><option value="cooperative">Cooperative / corporation</option></select></label>{target === 'cooperative' && <fieldset className="review-correction-documents"><legend>Documents requiring correction (optional)</legend>{application.documents.map((doc) => <label key={doc.id}><input type="checkbox" checked={documents.includes(doc.id)} onChange={(event) => setDocuments((current) => event.target.checked ? [...current, doc.id] : current.filter((id) => id !== doc.id))} />{doc.label}</label>)}</fieldset>}</>}
      {action === 'compliance' && <p>Respond to document notices in Submitted documents below, then explain how you addressed the required corrections.</p>}
      <label>{action === 'route' ? 'Correction instructions (required)' : action === 'compliance' ? 'Corrections completed (required)' : 'Reason (required)'}<textarea required maxLength={5000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      {approvalNeedsPreparation && <p role="status">Prepare the authority or permit in the Details tab before approving. You can still return or disapprove this application.</p>}
      {action === 'compliance' && outstandingDocuments && <p role="status">Respond to every outstanding document notice before submitting compliance.</p>}
      <button type="submit" className="dash-button dash-primary" disabled={!reason.trim() || approvalNeedsPreparation || (action === 'compliance' && outstandingDocuments)}>{busy ? 'Saving…' : action === 'recommendation' ? 'Save recommendation' : action === 'decision' ? 'Save final decision' : action === 'route' ? 'Send corrections' : 'Submit compliance for evaluation'}</button>
    </fieldset></form>}
    {error && <p role="alert" className="review-workflow-error">{error} <button type="button" className="admin-link" onClick={() => window.location.reload()}>Refresh application</button></p>}
    {message && <p role="status">{message}</p>}
    {state.history.length > 0 && <details className="review-workflow-history"><summary>Review and correction history ({state.history.length})</summary><p>All earlier recommendations and decisions are preserved. Times are shown in Philippine time.</p><ol>{[...state.history].reverse().map((entry) => <li key={entry.id}><strong>{eventLabel(entry)}</strong><p>{entry.reason}</p><small>{entry.actor} · {reviewRoles[entry.role] || entry.role} · {dateLabel(entry.at)} · Round {entry.round}</small>{entry.changes_recommendation && <p>The Department Head changed the recommended decision.</p>}</li>)}</ol></details>}
  </section>
}
