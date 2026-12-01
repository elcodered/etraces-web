import { useState } from 'react'
import { complaintTrackingUrl } from '../lib/complaints.js'

export default function ComplaintTracking({ receipt }) {
  const [reference, setReference] = useState(receipt?.reference || '')
  function track(event) {
    event.preventDefault()
    window.location.assign(complaintTrackingUrl(reference))
  }
  return <section className="sumbong-history" id="track-complaint" aria-labelledby="track-title"><div className="sumbong-review-heading"><div><span className="dash-eyebrow">FOLLOW YOUR CONCERN</span><h2 id="track-title">Track a complaint</h2></div></div><div className="sumbong-card"><p className="sumbong-hint">Enter your complete reference number to open your complaint’s tracking page. See the current processing stage and complaint details, with no account needed.</p><form onSubmit={track}><label className="sumbong-field">Complaint reference number<input type="text" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={50} required autoComplete="off" spellCheck="false" placeholder="CMP-…" /></label><div className="sumbong-actions"><span>Keep your reference and tracking link private. Anyone with them can view the complaint details.</span><button className="dash-button dash-primary">Open tracking page</button></div></form></div></section>
}
