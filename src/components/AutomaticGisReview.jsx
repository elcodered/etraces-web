import { useState } from 'react'
import ImageRouteMap from './ImageRouteMap.jsx'

export default function AutomaticGisReview({ revision, permissions, busy, onAction, onAdvanced }) {
  const [confirmed, setConfirmed] = useState(false)
  const [reverse, setReverse] = useState(Boolean(revision.settings?.reverse_direction))
  const [notes, setNotes] = useState('')
  const processing = revision.status === 'processing'
  const automation = revision.settings?.automation
  const ready = automation?.state === 'ready' && Boolean(revision.visualization?.main?.length)
  const payload = () => ({ geometry: revision.geometry || { type: 'FeatureCollection', features: [] }, control_points: revision.control_points || [], settings: { ...revision.settings, reverse_direction: reverse }, alignment_verified: true })
  const invoke = (action) => onAction(action, action === 'submit' ? payload() : null, notes).catch(() => {})
  return <section className="gis-auto-review" aria-label="Automatic map conversion">
    <div className="gis-section-heading"><div><span className="dash-eyebrow">AUTOMATIC CONVERSION</span><h3>{processing ? 'We’re preparing your route map.' : ready ? 'Your route preview is ready.' : 'Let’s check your map image.'}</h3><p>{processing ? 'The system finds the map area, traces colored route lines, and builds an interactive preview. No control points or drawing tools are needed for the image view.' : 'Check whether the highlighted lines follow the routes in your PNG. The technical editor is optional.'}</p></div><button className="admin-link" type="button" disabled={busy || processing} onClick={onAdvanced}>Advanced GIS tools (optional)</button></div>
    {processing && <div className="gis-auto-progress" role="status"><span className="gis-auto-spinner" /><strong>Finding the map area · tracing routes · preparing the preview</strong><p>You can leave this page and come back. Conversion keeps running in the background.</p></div>}
    {revision.processing_error && <p className="gis-feedback gis-feedback-error" role="alert">{revision.processing_error}</p>}
    {!processing && automation?.enhancement?.applied && <p className="gis-feedback" role="status">Automatic image cleanup applied: {automation.enhancement.panels_excluded} annotation panels excluded from tracing. Route colors were sampled and the analysis image was sharpened and cleaned. Your original PNG is unchanged.</p>}
    {!processing && (automation?.warnings || []).map((warning) => <p key={warning} className="gis-feedback">{warning}</p>)}
    {revision.review_notes && <p className="gis-feedback">Review comments: {revision.review_notes}</p>}
    {revision.visualization && <ImageRouteMap key={`${revision.id}-${revision.status}`} visualization={{ ...revision.visualization, reverse_direction: reverse }} draft={revision.status !== 'published'} />}
    {!processing && !revision.visualization && <p className="gis-empty">No preview is available yet. Use “Build map automatically” below to prepare it.</p>}
    {!processing && <div className="gis-auto-results"><div><strong>{automation?.main_segments ?? 0}</strong><span>Main route segments traced</span></div><div><strong>{automation?.benefiting_segments ?? 0}</strong><span>Red / orange segments traced</span></div><div><strong>Image map</strong><span>Follows your PNG without guessing GPS coordinates</span></div></div>}
    {permissions.edit && !processing && <><div className="gis-actions"><button type="button" disabled={busy} onClick={() => invoke('automatic')}>Build map automatically</button>{ready && ['draft', 'rejected'].includes(revision.status) && <label className="gis-check"><input type="checkbox" checked={reverse} disabled={busy} onChange={(event) => { setReverse(event.target.checked); setConfirmed(false) }} />Reverse animation direction</label>}</div>{ready && ['draft', 'rejected'].includes(revision.status) && <div className="gis-auto-confirm"><h4>Does this look like your uploaded route map?</h4><label className="gis-check"><input type="checkbox" disabled={busy} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />The highlighted route lines match the PNG, and no legend samples were mistaken for routes.</label><button className="dash-button dash-primary" type="button" disabled={busy || !confirmed} onClick={() => invoke('submit')}>Looks correct — submit for approval</button></div>}</>}
    {revision.status === 'needs_review' && <div className="gis-auto-confirm"><h4>Ready for administrator approval</h4><p>The image preview is prepared. Review it above, then approve or return it with comments.</p>{permissions.review && <><label>Review comments<textarea value={notes} maxLength={5000} onChange={(event) => setNotes(event.target.value)} /></label><div className="gis-actions"><button type="button" disabled={busy} onClick={() => invoke('approve')}>Approve this preview</button><button type="button" disabled={busy || !notes.trim()} onClick={() => invoke('reject')}>Return for correction</button></div></>}</div>}
    {permissions.publish && revision.status === 'approved' && <div className="gis-auto-confirm"><h4>Approved and ready to publish</h4><p>Publishing makes this preview available when users hover over or open the route card.</p><button className="dash-button dash-primary" type="button" disabled={busy} onClick={() => invoke('publish')}>Publish route map</button></div>}
    {revision.status === 'published' && <p className="gis-feedback" role="status">This route map is published. Clients can now open it from the route finder.</p>}
    {permissions.publish && !processing && revision.status !== 'archived' && <div className="gis-actions"><button type="button" disabled={busy} onClick={() => invoke('archive')}>Archive &amp; withdraw public map</button></div>}
  </section>
}
