import Icon from './PortalIcon.jsx'
import './SpecialPermitProgress.css'

import { specialPermitStages, franchiseStages, originalDocumentsInstruction } from '../lib/specialPermit.js'
const dateLabel = (value) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

export default function SpecialPermitProgress({ application }) {
  const labels = application.application_type === 'special_permit' ? specialPermitStages : franchiseStages
  const progress = application.processing
  if (!progress) return null
  return <section className="permit-progress" aria-label="Application processing progress"><div className="permit-progress-heading"><span className="dash-eyebrow">APPLICATION PROCESSING</span><strong>{labels[progress.stage]}</strong></div><div className="permit-progress-scroll" role="region" aria-label="Application processing steps"><ol>{Object.entries(labels).map(([key, label], index) => {
    const current = progress.stage === key
    const latest = progress.history.findLast((event) => event.stage === key)
    const at = latest?.at || (key === 'submitted' ? application.created_at : current ? progress.updated_at : null)
    return <li key={key} className={current ? 'is-current' : at ? 'is-recorded' : ''} aria-current={current ? 'step' : undefined}><span className="permit-progress-marker" aria-hidden="true">{at && !current ? '✓' : index + 1}</span><strong>{key === 'submitted' ? `Submitted by ${progress.cooperative || 'cooperative'}` : key === 'evaluating' ? `Under evaluation${progress.evaluator ? ` by ${progress.evaluator.name}` : ''}` : label}</strong>{key === 'evaluating' && !progress.evaluator && <small>Evaluator not yet assigned</small>}{at && <time dateTime={at}>{dateLabel(at)}<small>Philippine time</small></time>}</li>
  })}</ol></div>{['complied', 'completed'].includes(progress.stage) && application.status === 'Approved' && <div className="permit-progress-complied"><Icon name="check" /><div><strong>{application.application_type === 'special_permit' ? 'Completed!' : 'Complied!'}</strong><p>{application.application_type === 'special_permit' ? application.completion?.message : originalDocumentsInstruction}</p>{application.application_type === 'special_permit' && application.completion?.permit && <a className="dash-button dash-primary" href={application.completion.permit.url}>Download your Special Permit <Icon name="document" /></a>}</div></div>}</section>
}
