import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './PortalIcon'
import { handleDialogClose } from '../lib/dialogEvents.js'
import './DocumentPreview.css'

export default function DocumentPreview({ document, onClose, embedded = false }) {
  const dialog = useRef(null)
  const previewBody = useRef(null)
  const image = useRef(null)
  const drag = useRef(null)
  const zoomAnchor = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [imageSize, setImageSize] = useState(null)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const [preview, setPreview] = useState({ url: '', type: '', loading: true, error: '' })

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current
    const body = previewBody.current
    if (!anchor || !image.current) return
    const bounds = image.current.getBoundingClientRect()
    const viewportBounds = body.getBoundingClientRect()
    body.scrollLeft += bounds.left - viewportBounds.left + anchor.ratioX * bounds.width - anchor.x
    body.scrollTop += bounds.top - viewportBounds.top + anchor.ratioY * bounds.height - anchor.y
    zoomAnchor.current = null
  }, [zoom])

  useEffect(() => {
    const body = previewBody.current
    const observer = new ResizeObserver(() => setViewport({ width: body.clientWidth, height: body.clientHeight }))
    observer.observe(body)
    return () => observer.disconnect()
  }, [])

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
        setZoom(1)
        setRotation(0)
        drag.current = null
        zoomAnchor.current = null
        setDragging(false)
        setImageSize(null)
        if (previewBody.current) previewBody.current.scrollTo(0, 0)
        setPreview({ url: objectUrl, type: blob.type, loading: false, error: '' })
      } catch (error) {
        if (!controller.signal.aborted) setPreview({ url: '', type: '', loading: false, error: error.message || 'Unable to connect. Please try again.' })
      }
    }
    load()
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [document.url, embedded, attempt])

  const sideways = rotation % 180 !== 0
  const fitWidth = imageSize ? (sideways ? imageSize.height : imageSize.width) : 0
  const fitHeight = imageSize ? (sideways ? imageSize.width : imageSize.height) : 0
  const fitScale = imageSize ? Math.min(Math.max(1, viewport.width - 48) / fitWidth, Math.max(1, viewport.height - 48) / fitHeight, 1) : 1
  const imageWidth = imageSize ? imageSize.width * fitScale * zoom : 0
  const imageHeight = imageSize ? imageSize.height * fitScale * zoom : 0
  const rotatedWidth = sideways ? imageHeight : imageWidth
  const rotatedHeight = sideways ? imageWidth : imageHeight
  const isImage = preview.url && preview.type.startsWith('image/')

  function fitImage() {
    zoomAnchor.current = null
    setZoom(1)
    previewBody.current.scrollTo(0, 0)
  }

  function rotateImage(direction) {
    drag.current = null
    setDragging(false)
    fitImage()
    setRotation((current) => (current + direction + 360) % 360)
  }

  function toggleZoom(clientX, clientY) {
    if (!imageSize) return
    if (zoom > 1) { fitImage(); return }
    const bounds = image.current.getBoundingClientRect()
    const bodyBounds = previewBody.current.getBoundingClientRect()
    zoomAnchor.current = {
      ratioX: Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width)),
      ratioY: Math.max(0, Math.min(1, (clientY - bounds.top) / bounds.height)),
      x: clientX - bodyBounds.left, y: clientY - bodyBounds.top,
    }
    setZoom(2.5)
  }

  function startDrag(event) {
    if (!imageSize || !event.isPrimary || event.button !== 0) return
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: previewBody.current.scrollLeft, top: previewBody.current.scrollTop, moved: false }
  }

  function moveDrag(event) {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!start.moved && Math.hypot(dx, dy) > 5) { start.moved = true; setDragging(zoom > 1) }
    if (start.moved && zoom > 1) {
      previewBody.current.scrollLeft = start.left - dx
      previewBody.current.scrollTop = start.top - dy
    }
  }

  function endDrag(event) {
    const start = drag.current
    drag.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    if (start && start.id === event.pointerId && !start.moved && event.type === 'pointerup') toggleZoom(event.clientX, event.clientY)
  }

  function imageKeyDown(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const bounds = previewBody.current.getBoundingClientRect()
      toggleZoom(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2)
    } else if (zoom > 1 && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      fitImage()
    } else if (zoom > 1 && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault()
      previewBody.current.scrollBy({ left: event.key === 'ArrowLeft' ? -60 : event.key === 'ArrowRight' ? 60 : 0, top: event.key === 'ArrowUp' ? -60 : event.key === 'ArrowDown' ? 60 : 0 })
    }
  }

  const content = <>
      <div className="document-preview-header"><span className="document-preview-icon"><Icon name="document" /></span><div><span className="dash-eyebrow">DOCUMENT PREVIEW</span><h2 id={embedded ? 'embedded-document-preview-title' : 'document-preview-title'}>{document.label}</h2></div>{!embedded && <button className="admin-icon-button" type="button" aria-label="Close document preview" onClick={() => dialog.current.close()}><Icon name="close" /></button>}</div>
      <div ref={previewBody} className={`document-preview-body${isImage ? ' document-preview-body-image' : ''}`}>
        {preview.loading && <div className="document-preview-message" role="status"><span className="document-preview-spinner" />Loading document…</div>}
        {preview.error && <div className="document-preview-message" role="alert"><Icon name="document" /><h3>Unable to preview document</h3><p>{preview.error}</p><button className="dash-button dash-outline" type="button" onClick={() => { if (embedded) { setPreview({ url: '', type: '', loading: true, error: '' }); setAttempt((value) => value + 1) } else dialog.current.close() }}>{embedded ? 'Try again' : 'Back to record'}</button></div>}
        {preview.url && (preview.type === 'application/pdf'
          ? <iframe className="document-preview-pdf" src={preview.url} title={`${document.label} PDF preview`} />
          : <div className={`document-preview-image${zoom > 1 ? ' is-zoomed' : ''}${dragging ? ' is-dragging' : ''}`} role="button" tabIndex={0} aria-label={`${document.label}. ${zoom > 1 ? 'Drag to move around. Click to zoom out.' : 'Click to zoom in.'} Keyboard: Enter to toggle zoom, arrow keys to move, Escape to fit.`} aria-pressed={zoom > 1} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={() => { drag.current = null; setDragging(false) }} onKeyDown={imageKeyDown} style={imageSize ? { width: Math.max(viewport.width, rotatedWidth + 48), height: Math.max(viewport.height, rotatedHeight + 48) } : undefined}><img ref={image} key={preview.url} src={preview.url} alt={document.label} draggable={false} style={imageSize ? { width: imageWidth, height: imageHeight, maxWidth: 'none', maxHeight: 'none', transform: `rotate(${rotation}deg)` } : undefined} onLoad={(event) => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} onError={() => setPreview((current) => ({ ...current, error: 'This image could not be displayed.', url: '' }))} /></div>)}
      </div>
      <footer className="document-preview-footer"><span>{isImage ? (zoom > 1 ? 'Drag to move · Click to zoom out' : 'Click the picture to zoom in') : preview.type === 'application/pdf' ? 'PDF document' : 'Private verification document'}</span>{isImage && <div className="document-preview-rotation" role="group" aria-label="Image rotation"><button className="dash-button dash-outline" type="button" disabled={!imageSize} onClick={() => rotateImage(-90)} aria-label="Rotate image left 90 degrees">↶ Rotate left</button><span role="status" aria-live="polite">{rotation}°</span><button className="dash-button dash-outline" type="button" disabled={!imageSize} onClick={() => rotateImage(90)} aria-label="Rotate image right 90 degrees">↷ Rotate right</button></div>}{!embedded && <button className="dash-button dash-outline" type="button" onClick={() => dialog.current.close()}>Close preview</button>}</footer>
  </>
  if (embedded) return <section className="admin-document-preview document-preview-embedded" aria-labelledby="embedded-document-preview-title">{content}</section>
  return <dialog ref={dialog} className="admin-document-preview" aria-labelledby="document-preview-title" onClose={(event) => handleDialogClose(event, onClose)} onCancel={(event) => event.stopPropagation()} onClick={(event) => { if (event.target === dialog.current) dialog.current.close() }}>{content}</dialog>
}
