import { useEffect, useState } from 'react'
import seal from '../assets/images/Butuan_logo.png'
import ThemeToggle from '../components/ThemeToggle.jsx'
import ComplaintResolutionDocuments from '../components/ComplaintResolutionDocuments.jsx'
import ComplaintTimeline from '../components/ComplaintTimeline.jsx'
import ComplaintTracking from '../components/ComplaintTracking.jsx'
import { api } from '../lib/auth'
import { complaintGroups } from '../lib/complaints.js'
import './Dashboard.css'
import './GuestGuide.css'
import './ESumbong.css'

function readReference() {
  try { return decodeURIComponent(window.location.hash.slice(1)).trim().toUpperCase() } catch { return '' }
}

export default function ComplaintTrackingPage() {
  const [reference, setReference] = useState(readReference)
  const [complaint, setComplaint] = useState(null)
  const [loading, setLoading] = useState(Boolean(reference))
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    function onHashChange() {
      const next = readReference()
      setReference(next); setComplaint(null); setError(''); setLoading(Boolean(next))
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  useEffect(() => {
    document.title = 'Complaint Tracking | e-Sumbong'
    if (!reference) return
    let active = true
    api('/public/complaints/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference }) })
      .then((result) => { if (active) setComplaint(result.complaint) })
      .catch((exception) => { if (active) setError(exception.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reference, retry])
  function refresh() { setLoading(true); setError(''); setRetry((value) => value + 1) }
  return <div className="traces-dashboard sumbong-public"><div className="guest-ribbon">TRACES e-Sumbong <span>·</span> Complaint reference tracking</div><header className="guest-header"><div className="guest-header-inner"><a href="/guest" className="guest-brand"><span className="guest-seal"><img src={seal} alt="City Government of Butuan seal" /></span><span><strong>TRACES <i>/</i> <small>E-SUMBONG</small></strong><span>City Government of Butuan</span></span></a><nav className="guest-nav" aria-label="Complaint tracking navigation"><a href="/e-sumbong">File a complaint</a><a href="/e-sumbong/track">Track another complaint</a></nav><ThemeToggle /></div></header>
    <main className="sumbong-page"><header className="sumbong-hero"><span className="dash-eyebrow">CTTMD · PUBLIC ASSISTANCE AND COMPLAINTS DESK</span><h1>Your complaint, <em>step by step.</em></h1><p>Follow the processing stage selected by PACD personnel and review your submitted complaint details.</p></header>
      {reference && <div className="sumbong-card"><div className="sumbong-review-heading"><h2>Complaint tracking</h2><button className="dash-button dash-outline" type="button" disabled={loading} onClick={refresh}>{loading ? 'Checking…' : 'Refresh progress'}</button></div><p className="sumbong-hint">You can bookmark this page or reload it to return to this reference. Keep the link private; anyone with it can view these complaint details.</p>{loading ? <p role="status">Loading the latest complaint progress…</p> : error ? <p className="sumbong-error" role="alert">{error}</p> : complaint && <><ComplaintTimeline complaint={complaint} /><ComplaintResolutionDocuments documents={complaint.resolution_documents} resolved={complaint.status === 'done'} /><section className="sumbong-review" aria-label="Submitted complaint details"><h2>Complaint details</h2>{complaintGroups.slice(1).map((group) => <section key={group.title}><h3>{group.title}</h3><dl>{group.fields.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{complaint.details[key] || 'Not provided'}</dd></div>)}</dl></section>)}</section></>}</div>}
      {(!reference || error) && <ComplaintTracking />}
    </main><footer className="sumbong-public-footer">City Transportation and Traffic Management Department · CTTMD-PACD</footer></div>
}
