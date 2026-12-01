import './AccountAuditTrail.css'

import { accountStatus, accountAction } from '../lib/accountApproval.js'

export default function AccountAuditTrail({ events = [] }) {
  return <section className="account-audit"><h3>Account approval history</h3><p>Times are shown in Philippine time.</p>{!events.length && <p>No recorded audit events are available for this account.</p>}<ol>{[...events].reverse().map((entry) => <li key={entry.id}><strong>{accountAction(entry.action)}</strong><p>{entry.previous_status === null && entry.action !== 'registered' ? 'Not recorded' : accountStatus(entry.previous_status)} → {accountStatus(entry.new_status)}</p>{entry.document && <p>{entry.document.replaceAll('_', ' ')}{entry.filename ? ` · ${entry.filename}` : ''}</p>}<p>{entry.reason}</p><small>{entry.actor} · {new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.at))}</small></li>)}</ol></section>
}
