import { useState } from 'react'
import { api, useAuth } from '../lib/auth'
import SpecialPermitCompletion from './SpecialPermitCompletion.jsx'
import SpecialPermitProgress from './SpecialPermitProgress.jsx'
import { specialPermitStages, franchiseStages } from '../lib/specialPermit.js'

export default function SpecialPermitProcessingControl({ application, onSaved }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const user = useAuth()
  const isEvaluator = (user.access_role || user.role) === 'evaluator'
  const labels = application.application_type === 'special_permit' ? specialPermitStages : franchiseStages
  const stages = Object.keys(labels)
  const current = application.processing?.stage || 'submitted'
  const claimEvaluation = current === 'evaluating' && !application.processing?.evaluator
  const next = claimEvaluation ? current : stages[stages.indexOf(current) + 1]
  const canAdvance = !isEvaluator || (['submitted', 'evaluating'].includes(current) && ['evaluating', 'endorsed'].includes(next))
  const missingFile = application.application_type === 'special_permit' && ((next === 'verified' && !application.completion?.receipt) || (next === 'completed' && !application.completion?.permit))
  const paused = ['Needs changes', 'Rejected'].includes(application.status)
  async function advance() {
    if (!next || saving || !canAdvance || missingFile) return
    setSaving(true); setError('')
    try {
      const result = await api(`/admin/applications/${application.apiId}/processing-stage`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ processing_stage: next }) })
      onSaved(result.application)
    } catch (exception) { setError(exception.message) } finally { setSaving(false) }
  }
  return <section className="permit-admin-processing"><SpecialPermitProgress application={application} /><SpecialPermitCompletion application={application} onSaved={onSaved} />{next && canAdvance && <div className="permit-admin-next"><h3>Update processing step</h3><p>{claimEvaluation ? 'Assign yourself as the evaluator for this application.' : `Next step: ${labels[next]}`}</p>{next === 'evaluating' && <p>The signed-in staff member will be recorded as the evaluator.</p>}{paused && <p>Resume the application’s review before advancing its processing step.</p>}<button className="dash-button dash-primary" type="button" disabled={saving || paused || missingFile} onClick={advance}>{saving ? 'Saving…' : claimEvaluation ? 'Assign myself as evaluator' : next === 'completed' ? 'Mark Completed' : next === 'verified' ? 'Verify payment receipt' : next === 'complied' ? 'Mark Complied' : 'Advance to next step'}</button></div>}{isEvaluator && !canAdvance && <p>Endorsed for Section Head and Division Head review. This application is now read-only for evaluators.</p>}{error && <p className="admin-feedback" role="alert">{error}</p>}</section>
}
