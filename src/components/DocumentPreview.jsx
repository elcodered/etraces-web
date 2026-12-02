import { useEffect, useRef, useState } from 'react'
import Icon from './PortalIcon'
import { handleDialogClose } from '../lib/dialogEvents.js'
import './DocumentPreview.css'

export default function DocumentPreview({ document, onClose, embedded = false }) {
  const dialog = useRef(null)
  const [attempt, setAttempt] = useState(0)
  const [preview, setPreview] = useState({ url: '', type: '', loading: true, error: '' })

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''
    if (!embedded && !dialog.current.open) dialog.current.showModal()
    async function load() {
      try {
        const response = await fetch(document.url, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }, signal: controller.signal })
        if (!response.ok) {
          const messages = { 401: 'Your session has expired. Sign in again to view this document.', 403: 'You do not have permission to view this document.', 404: 'The stored file could not be found. Please contact CTTMD to restore the original upload or arrange a replacement. Your application record is still saved.', 415: 'This file type cannot be previewed. Please upload a PDF, JPG, or PNG.' }
          throw new Error(messages[response.status] || 'The document could not be loaded. Please try again.')
        }
        const blob = await response.blob()
        if (!['application/pdf', 'image/jpeg', 'image/png'].includes(blob.type)) throw new Error('This file type cannot be previewed.')
        if (!blob.size) throw new Error('This document is empty.')
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setPreview({ url: objectUrl, type: blob.type, loading: false, error: '' })
      } catch (error) {
        if (!controller.signal.aborted) setPreview({ url: '', type: '', loading: false, error: error.message || 'Unable to connect. Please try again.' })
      }
    }
    load()
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [document.url, embedded, attempt])

  const content = <>
      <div className="document-preview-header"><span className="document-preview-icon"><Icon name="document" /></span><div><span className="dash-eyebrow">DOCUMENT PREVIEW</span><h2 id={embedded ? 'embedded-document-preview-title' : 'document-preview-title'}>{document.label}</h2></div>{!embedded && <button className="admin-icon-button" type="button" aria-label="Close document preview" onClick={() => dialog.current.close()}><Icon name="close" /></button>}</div>
      <div className="document-preview-body">
        {preview.loading && <div className="document-preview-message" role="status"><span className="document-preview-spinner" />Loading document…</div>}
        {preview.error && <div className="document-preview-message" role="alert"><Icon name="document" /><h3>Unable to preview document</h3><p>{preview.error}</p><button className="dash-button dash-outline" type="button" onClick={() => { if (embedded) { setPreview({ url: '', type: '', loading: true, error: '' }); setAttempt((value) => value + 1) } else dialog.current.close() }}>{embedded ? 'Try again' : 'Back to record'}</button></div>}
        {preview.url && (preview.type === 'application/pdf'
          ? <iframe className="document-preview-pdf" src={preview.url} title={`${document.label} PDF preview`} />
          : <div className="document-preview-image"><img src={preview.url} alt={document.label} onError={() => setPreview((current) => ({ ...current, error: 'This image could not be displayed.', url: '' }))} /></div>)}
      </div>
      <footer className="document-preview-footer"><span>{preview.type === 'application/pdf' ? 'PDF document' : preview.type.startsWith('image/') ? 'Image document' : 'Private verification document'}</span><div>{preview.url && <a href={preview.url} target="_blank" rel="noopener noreferrer" className="admin-link">Open full view ↗</a>}{!embedded && <button className="dash-button dash-outline" type="button" onClick={() => dialog.current.close()}>Close preview</button>}</div></footer>
  </>
  if (embedded) return <section className="admin-document-preview document-preview-embedded" aria-labelledby="embedded-document-preview-title">{content}</section>
  return <dialog ref={dialog} className="admin-document-preview" aria-labelledby="document-preview-title" onClose={(event) => handleDialogClose(event, onClose)} onCancel={(event) => event.stopPropagation()} onClick={(event) => { if (event.target === dialog.current) dialog.current.close() }}>{content}</dialog>
}
