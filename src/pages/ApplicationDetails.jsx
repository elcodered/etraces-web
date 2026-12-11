import UnitDocumentGroups from '../components/UnitDocumentGroups.jsx'
import ApplicationReview from '../components/ApplicationReview.jsx'
import { useEffect, useState } from 'react'
import DocumentPreview from '../components/DocumentPreview.jsx'
import { ClientDocumentResponse } from '../components/DocumentCompliance'
import SpecialPermitCompletion from '../components/SpecialPermitCompletion.jsx'
import SpecialPermitProgress from '../components/SpecialPermitProgress.jsx'
import Dashboard from './Dashboard'
import Icon from '../components/PortalIcon'
import { api, useAuth } from '../lib/auth'
import { mapApplication, documentStatus } from '../lib/franchise'
import './ApplicationDetails.css'

const statusDescription = {
  'Awaiting review': 'Your application has been received and is waiting for CTTMD review.',
  'In review': 'CTTMD is reviewing your application and supporting documents.',
  'Needs changes': 'Please check the document notices and administrator’s notes for required corrections.',
  Approved: 'Your application has been approved by CTTMD.',
  Rejected: 'CTTMD has reviewed this application. Please refer to the administrator’s notes.',
}
const formatDate = (value) => new Intl.DateTimeFormat('en-PH', { dateStyle: 'long', timeZone: 'Asia/Manila' }).format(new Date(value))

export default function ApplicationDetails({ reference }) {
  const user = useAuth()
  const [application, setApplication] = useState(null)
  const [previewDocument, setPreviewDocument] = useState(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    api(`/franchise/applications/${encodeURIComponent(reference)}`).then((result) => {
      if (!active) return
      setApplication(mapApplication(result.application)); setError('')
    }).catch((exception) => {
      if (active) setError(exception.status === 404 ? 'This application was not found or is not available to your account.' : exception.message)
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reference, refresh])

  function refreshApplication() { setLoading(true); setRefresh((value) => value + 1) }

  return (
    <Dashboard title={`${reference} · Application details`}>
      <main id="dashboard-main" className="application-page">
        <a className="application-back" href="/dashboard#my-activity">← Back to My activity</a>
        {loading ? <div className="application-loading" role="status"><Icon name="clock" /><h1>Loading your application…</h1></div> : error ? <div className="application-loading" role="alert"><h1>Application unavailable</h1><p>{error}</p><button type="button" className="dash-button dash-primary" onClick={refreshApplication}>Try again</button></div> : application && <>
          <header className="application-page-heading"><div><span className="dash-eyebrow">{application.type.toUpperCase()}</span><h1>{application.id}</h1><p>Submitted {formatDate(application.created_at)} <span>·</span> {user.cooperative_name}</p></div><button type="button" className="dash-button dash-outline" onClick={refreshApplication}><Icon name="clock" /> Refresh status</button></header>
          {application.processing && <SpecialPermitProgress application={application} />}<SpecialPermitCompletion application={application} onSaved={refreshApplication} />
          {(application.application_type !== 'special_permit' || ['Needs changes', 'Rejected'].includes(application.status)) && <><section className={`application-status-card application-status-${application.status.toLowerCase().replaceAll(' ', '-')}`} aria-label="Application status"><span className="application-status-icon"><Icon name={application.status === 'Approved' ? 'check' : 'clock'} /></span><div><strong>{application.status}</strong><p>{statusDescription[application.status]}</p></div><span className="application-received">Submission received ✓</span></section></>}
          <ApplicationReview application={application} onSaved={refreshApplication} client />
          {application.reviewNotes && <section className="application-review-notes" aria-labelledby="review-notes-heading"><Icon name="message" /><div><h2 id="review-notes-heading">Administrator’s notes</h2><p>{application.reviewNotes}</p></div></section>}
          <nav className="application-section-nav" aria-label="Application sections"><a href="#application-overview">Overview</a><a href="#application-units">Operational units <span>{application.units.length}</span></a><a href="#application-documents">Documents <span>{application.documents.length}</span></a></nav>
          <div className="application-page-grid">
            <div className="application-main-column">
              <section id="application-overview" className="application-card"><div className="application-card-heading"><span className="application-card-number">01</span><div><h2>Route application</h2><p>Your submitted route and proposed operations.</p></div><span className="application-route-code">{application.route}</span></div><h3 className="application-route-name">{application.route_name}</h3><dl className="application-route-totals"><div><dt>Proposed units</dt><dd>{application.count}</dd></div><div><dt>Authorized units{application.application_type !== 'special_permit' && ' (TRP)'}</dt><dd>{application.current_authorized_units ?? application.authorized_units ?? 'N/A'}</dd></div><div><dt>Authorized units at submission</dt><dd>{application.authorized_units ?? 'N/A'}</dd></div><div><dt>{application.application_type === 'special_permit' ? 'Reason for application' : application.application_type === 'dropping_substitution' ? 'Application' : 'NAU undertaking'}</dt><dd className="application-text-value">{application.application_type === 'special_permit' ? application.reason_label : application.application_type === 'dropping_substitution' ? 'Dropping and Substitution' : application.count < application.authorized_units ? 'Required · Submitted' : 'Not required'}</dd></div></dl>{application.application_type === 'dropping_substitution' && <div className="application-request-details"><strong>Franchise Ordinance No.: {application.franchise_number}</strong>{application.reason && <p>{application.reason}</p>}</div>}{application.application_type === 'special_permit' && application.reason && <div className="application-request-details"><strong>Other reason</strong><p>{application.reason}</p></div>}</section>
              <section id="application-units" className="application-card"><div className="application-card-heading"><span className="application-card-number">02</span><div><h2>Operational units</h2><p>{application.application_type === 'special_permit' ? 'MV file numbers, plates, OR/CR, and insurance for each unit.' : 'MV file numbers, body numbers, plates, and corresponding OR/CR.'}</p></div></div><div className="application-unit-table"><table><thead><tr><th>Unit</th><th>MV file number</th>{application.application_type !== 'special_permit' && <th>Body number</th>}<th>Plate number</th><th>OR/CR</th>{application.application_type === 'special_permit' && <th>Insurance</th>}</tr></thead><tbody>{application.units.map((unit, index) => {
                const document = application.documents.find((item) => item.key === `orcr-${unit.id}`)
                return <tr key={unit.id}><td>{String(index + 1).padStart(2, '0')}</td><td>{unit.mv}</td>{application.application_type !== 'special_permit' && <td>{unit.body}</td>}<td>{unit.plate}{unit.replacement && <small className="nf-replacement-summary">Unit to be substituted: MV {unit.replacement.mv} · Body {unit.replacement.body} · Plate {unit.replacement.plate}</small>}</td><td>{document ? <button type="button" className="application-preview-link" onClick={() => setPreviewDocument(document)} aria-label={`View OR/CR for unit ${index + 1}`}>View OR/CR ↗</button> : 'Not available'}</td>{application.application_type === "special_permit" && <td>{application.documents.find((item) => item.key === `insurance-${unit.id}`) ? <button type="button" className="application-preview-link" onClick={() => setPreviewDocument(application.documents.find((item) => item.key === `insurance-${unit.id}`))}>View insurance ↗</button> : "Not available"}</td>}</tr>
              })}</tbody></table></div></section>
              <section id="application-documents" className="application-card"><div className="application-card-heading"><span className="application-card-number">03</span><div><h2>Submitted documents</h2><p>Select View to preview a submitted file.</p></div></div><div className="application-documents-list"><UnitDocumentGroups application={application} documents={application.documents} renderDocument={(document, label = document.label) => <div key={document.id} className="application-document-entry"><button type="button" onClick={() => setPreviewDocument(document)} aria-label={`View ${document.label}`}><span className="application-document-icon"><Icon name="document" /></span><span className="application-document-copy"><strong>{label}</strong><small>{document.filename}</small></span><span className={`application-document-status${document.review_status === 'approved' ? ' is-approved' : document.reviewed ? ' is-reviewed' : document.review_status === 'nc' ? ' is-nc' : ''}`}>{documentStatus(document)}</span><span className="application-document-view">View <Icon name="arrow" /></span></button>{(document.notice || document.review_status === 'resubmitted') && <ClientDocumentResponse document={document} onSaved={refreshApplication} />}</div>} /></div>

              </section>

            </div>
            <aside className="application-sidebar"><section className="application-summary-card"><span className="dash-eyebrow">APPLICATION SUMMARY</span><h2>Everything in one place.</h2><dl><div><dt>Reference</dt><dd>{application.id}</dd></div><div><dt>Application type</dt><dd>{application.type}</dd></div><div><dt>Route applied</dt><dd>{application.route}</dd></div><div><dt>Units</dt><dd>{application.count}</dd></div><div><dt>Documents</dt><dd>{application.documents.length} submitted</dd></div><div><dt>Document checks</dt><dd>{application.documents.filter((item) => item.reviewed).length} reviewed</dd></div></dl></section><section className="application-cooperative-card"><Icon name="user" /><h2>{user.cooperative_name}</h2><p>{user.name}</p><small>{user.email}</small></section><div className="application-help"><h3>Have a question?</h3><p>Include your application reference when contacting CTTMD so the team can assist you.</p><a href={`mailto:cttmd@butuan.gov.ph?subject=${encodeURIComponent(`Application inquiry: ${application.id}`)}`}>Contact CTTMD ↗</a></div></aside>
          </div>
        </>}
      </main>
      {previewDocument && <DocumentPreview key={previewDocument.id} document={previewDocument} onClose={() => setPreviewDocument(null)} />}
    </Dashboard>
  )
}
