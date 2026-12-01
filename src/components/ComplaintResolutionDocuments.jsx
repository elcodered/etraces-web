import { useState } from 'react'
import DocumentPreview from './DocumentPreview.jsx'
import Icon from './PortalIcon.jsx'

export default function ComplaintResolutionDocuments({ documents = [], resolved = false }) {
  const [preview, setPreview] = useState(null)
  if (!documents.length) return null
  return <section className={`sumbong-resolution-card${resolved ? ' is-resolved' : ''}`} aria-label="Resolution documents">
    <div className="sumbong-resolution-heading"><span className="sumbong-resolution-icon"><Icon name={resolved ? 'check' : 'document'} /></span><div><span className="sumbong-resolution-eyebrow">{resolved ? 'COMPLAINT RESOLVED' : 'PACD DOCUMENTS'}</span><h3>{resolved ? 'Your resolution is ready to view' : 'Previously uploaded resolution documents'}</h3><p>Read the Formal Investigation Report/Resolution issued by PACD and view any supporting attachments.</p></div></div>
    <ul className="sumbong-resolution-files">{documents.map((file) => <li key={file.uuid}><span className="sumbong-resolution-file-icon"><Icon name="document" /></span><div><strong>{file.kind === 'report' ? 'Formal Investigation Report/Resolution' : 'Supporting attachment'}</strong><span>{file.name}</span></div><button type="button" className={`dash-button ${file.kind === 'report' ? 'dash-primary' : 'dash-outline'}`} onClick={() => setPreview({ ...file, label: file.kind === 'report' ? 'Formal Investigation Report/Resolution' : file.name })}>{file.kind === 'report' ? 'View Resolution' : 'View Attachment'}<Icon name="arrow" /></button></li>)}</ul>
    {preview && <DocumentPreview document={preview} onClose={() => setPreview(null)} />}
  </section>
}
