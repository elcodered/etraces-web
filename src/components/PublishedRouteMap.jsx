import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { api } from '../lib/auth'
import Icon from './PortalIcon.jsx'
import ImageRouteMap from './ImageRouteMap.jsx'
import './PublishedRouteMap.css'

const InteractiveRouteMap = lazy(() => import('./InteractiveRouteMap.jsx'))

export function PublishedRouteMap({ catalog, route, revisionId, compact = false }) {
  const [state, setState] = useState({ data: null, error: '', loading: true })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    api(`/public/route-maps/${encodeURIComponent(catalog)}/${encodeURIComponent(route.code)}`, { signal: controller.signal }).then((data) => {
      if (active) setState({ data, loading: false, error: '' })
    }).catch((error) => {
      if (active) setState({ data: null, loading: false, error: error.status === 404 ? 'An approved interactive map has not been published for this route yet.' : error.message })
    })
    return () => { active = false; controller.abort() }
  }, [catalog, route.code, revisionId, retry])
  if (state.loading) return <div className="route-map-message" role="status">Loading the published route map…</div>
  if (state.error) return <div className="route-map-message" role="status"><Icon name="permit" /><p>{state.error}</p><button type="button" onClick={() => { setState({ data: null, error: '', loading: true }); setRetry((value) => value + 1) }}>Check again</button></div>
  if (state.data.visualization?.mode === 'image') return <ImageRouteMap visualization={state.data.visualization} compact={compact} />
  return <Suspense fallback={<div className="route-map-message" role="status">Preparing the interactive map…</div>}><InteractiveRouteMap geometry={state.data.geometry} fitKey={state.data.revision_id} compact={compact} /></Suspense>
}

export function RouteMapDialog({ catalog, route, revisionId, onClose }) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current.showModal() }, [])
  return <dialog ref={dialog} className="route-map-dialog" aria-labelledby="route-map-dialog-title" onClose={onClose} onClick={(event) => { if (event.target === dialog.current) dialog.current.close() }}>
    <header><div><span>{catalog === 'special_permit' ? 'SPECIAL PERMIT' : 'FRANCHISE TRP'} · {route.code}</span><h2 id="route-map-dialog-title">{route.name}</h2><p>{revisionId ? 'Published interactive route map' : 'Route map availability'}</p></div><button type="button" aria-label="Close route map" onClick={() => dialog.current.close()}><Icon name="close" /></button></header>
    <PublishedRouteMap key={`${catalog}-${route.code}-${revisionId}`} catalog={catalog} route={route} revisionId={revisionId} />
  </dialog>
}
