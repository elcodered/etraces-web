import ComplaintReference from './ComplaintReference.jsx'
import { complaintStatuses } from '../lib/complaints.js'

function stageTime(value) {
  const utc = /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : `${value.replace(' ', 'T')}Z`
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(utc))
}

export default function ComplaintTimeline({ complaint }) {
  return <section className="sumbong-tracking-result" aria-label="Complaint processing progress"><div className="sumbong-review-heading"><h3>Current processing stage</h3><span className="sumbong-status">{complaintStatuses[complaint.status]}</span></div><ComplaintReference reference={complaint.reference} /><div className="sumbong-stage-scroll" role="region" aria-label="Processing stages; scroll horizontally to view all steps" tabIndex={0}><ol className="sumbong-stages">{Object.entries(complaintStatuses).map(([key, label], index) => {
    const current = key === complaint.status
    const latest = complaint.actions.findLast((entry) => entry.status === key)
    return <li key={key} className={current ? 'is-current' : latest ? 'is-reached' : ''} aria-current={current ? 'step' : undefined}><span className="sumbong-stage-marker" aria-hidden="true">{latest && !current ? '✓' : index + 1}</span><div><strong>{label}</strong>{!(key === 'done' && latest) && <small>{current ? 'PACD is at this step' : latest ? 'Stage recorded' : 'Not yet recorded'}</small>}{latest && <time>{stageTime(latest.created_at)} · Philippine time</time>}</div></li>
  })}</ol></div><details className="sumbong-stage-history"><summary>Processing stage history</summary><ol>{complaint.actions.map((entry, index) => <li key={index}><strong>{complaintStatuses[entry.status] || entry.status}</strong><time>{stageTime(entry.created_at)} · Philippine time</time></li>)}</ol></details></section>
}
