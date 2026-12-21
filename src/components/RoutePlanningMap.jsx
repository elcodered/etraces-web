import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { basemapStyle, satelliteTiles, satelliteAttribution } from '../lib/mapStyle.js'
import 'maplibre-gl/dist/maplibre-gl.css'
import './InteractiveRouteMap.css'

maplibregl.setWorkerUrl(workerUrl)
const empty = { type: 'FeatureCollection', features: [] }

export default function RoutePlanningMap({ routes, corridors, selectedId, selectedPart, editable, drawing, fitKey, fitRouteId, fitSource = '', onMapClick, onSelect, onMoveVertex, publicView = false, userLocation, destination, focusPoint, tripPath }) {
  const container = useRef(null)
  const mapRef = useRef(null)
  const callbacks = useRef({ onMapClick, onSelect, onMoveVertex, routes, drawing })
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [tileError, setTileError] = useState(false)
  const [showShared, setShowShared] = useState(true)
  const [basemap, setBasemap] = useState('street')
  useEffect(() => { callbacks.current = { onMapClick, onSelect, onMoveVertex, routes, drawing } }, [onMapClick, onSelect, onMoveVertex, routes, drawing])
  const data = useMemo(() => ({ type: 'FeatureCollection', features: routes.filter((route) => route.visible).flatMap((route) => route.lines.flatMap((line, part) => line.length >= 2 ? [{ type: 'Feature', properties: { route_id: route.id, name: route.name, kind: route.kind, color: route.color, part }, geometry: { type: 'LineString', coordinates: line } }] : [])) }), [routes])
  useEffect(() => {
    let map
    let active = true
    try {
      map = new maplibregl.Map({ container: container.current, style: basemapStyle(), center: [125.55, 8.95], zoom: 11, attributionControl: { compact: true } })
      mapRef.current = map
      map.addControl(new maplibregl.NavigationControl(), 'top-right')
      map.addControl(new maplibregl.FullscreenControl(), 'top-right')
      map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')
      map.on('error', (event) => {
        if (['street', 'satellite'].includes(event.sourceId) || /tile\.openstreetmap\.org/.test(event.error?.message || '')) setTileError(true)
        else setError('The planning map could not render. Reload this page to try again.')
      })
      map.on('load', () => {
        if (!active) return
        map.addSource('planning-routes', { type: 'geojson', data: empty })
        map.addSource('shared-sections', { type: 'geojson', data: empty })
        map.addSource('trip-path', { type: 'geojson', data: empty })
        map.addSource('trip-connections', { type: 'geojson', data: empty })
        map.addLayer({ id: 'planning-halo', type: 'line', source: 'planning-routes', paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.85 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'planning-existing', type: 'line', source: 'planning-routes', filter: ['==', ['get', 'kind'], 'existing'], paint: { 'line-color': ['get', 'color'], 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'planning-proposed', type: 'line', source: 'planning-routes', filter: ['==', ['get', 'kind'], 'proposed'], paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-dasharray': [2, 1.5] }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'planning-selected', type: 'line', source: 'planning-routes', filter: ['==', ['get', 'route_id'], ''], paint: { 'line-color': '#22b8aa', 'line-width': 8, 'line-opacity': 0.6 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'planning-shared', type: 'line', source: 'shared-sections', paint: { 'line-color': ['step', ['get', 'route_count'], '#e6a122', 3, '#ed6c2a', 5, '#d43850'], 'line-width': ['interpolate', ['linear'], ['get', 'route_count'], 2, 7, 5, 11], 'line-opacity': 0.8 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'trip-path', type: 'line', source: 'trip-path', paint: { 'line-color': '#22b8aa', 'line-width': 8 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'trip-connections', type: 'line', source: 'trip-connections', paint: { 'line-color': '#9959cc', 'line-width': 3, 'line-dasharray': [2, 2] } })
        map.on('click', (event) => {
          if (callbacks.current.drawing) { callbacks.current.onMapClick?.([event.lngLat.lng, event.lngLat.lat]); return }
          const shared = map.queryRenderedFeatures(event.point, { layers: ['planning-shared'] })[0]
          if (shared) {
            const ids = Array.isArray(shared.properties.route_ids) ? shared.properties.route_ids : JSON.parse(shared.properties.route_ids || '[]')
            const names = ids.map((id) => callbacks.current.routes.find((route) => route.id === id)?.name || id)
            new maplibregl.Popup().setLngLat(event.lngLat).setText(`${shared.properties.route_count} routes share this estimated corridor: ${names.join('; ')}`).addTo(map)
          }
          const feature = map.queryRenderedFeatures(event.point, { layers: ['planning-existing', 'planning-proposed'] })[0]
          if (feature) callbacks.current.onSelect?.(feature.properties.route_id, Number(feature.properties.part))
        })
        setReady(true)
      })
    } catch {
      queueMicrotask(() => { if (active) setError('Interactive planning maps need WebGL. Enable hardware acceleration or try another browser.') })
    }
    const observer = new ResizeObserver(() => map?.resize())
    observer.observe(container.current)
    return () => { active = false; observer.disconnect(); mapRef.current = null; map?.remove() }
  }, [])
  useEffect(() => {
    if (!ready) return
    const map = mapRef.current
    map.getSource('planning-routes').setData(data)
    map.getSource('shared-sections').setData(corridors || empty)
    map.setFilter('planning-selected', ['==', ['get', 'route_id'], selectedId || ''])
    map.moveLayer('planning-selected')
    map.moveLayer('trip-path')
    map.setPaintProperty('planning-selected', 'line-opacity', tripPath ? 0 : 0.6)
    map.getSource('trip-path').setData(tripPath ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: tripPath } } : empty)
    for (const layer of ['planning-existing', 'planning-proposed']) {
      map.setPaintProperty(layer, 'line-opacity', selectedId ? ['case', ['==', ['get', 'route_id'], selectedId], 1, 0.25] : 1)
    }
    map.setPaintProperty('planning-halo', 'line-opacity', selectedId ? 0.25 : 0.85)
  }, [ready, data, corridors, selectedId, tripPath])
  useEffect(() => {
    if (!ready) return
    const connections = tripPath?.length ? [[userLocation, tripPath[0]], [tripPath[tripPath.length - 1], destination]].filter((line) => line.every(Boolean)) : []
    mapRef.current.getSource('trip-connections').setData({ type: 'FeatureCollection', features: connections.map((coordinates) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } })) })
  }, [ready, tripPath, userLocation, destination])
  useEffect(() => {
    if (!ready) return
    const map = mapRef.current
    map.setLayoutProperty('planning-shared', 'visibility', showShared ? 'visible' : 'none')
    map.setLayoutProperty('street', 'visibility', basemap === 'street' ? 'visible' : 'none')
    if (map.getLayer('satellite')) map.setLayoutProperty('satellite', 'visibility', basemap === 'satellite' ? 'visible' : 'none')
    if (drawing) map.doubleClickZoom.disable()
    else map.doubleClickZoom.enable()
    map.getCanvas().style.cursor = drawing ? 'crosshair' : ''
  }, [ready, showShared, basemap, drawing])
  useEffect(() => {
    if (!ready) return
    const chosen = callbacks.current.routes.filter((route) => route.visible && (!fitRouteId || route.id === fitRouteId) && (!fitSource || route.source === fitSource))
    const points = tripPath ? [...tripPath, ...(userLocation ? [userLocation] : []), ...(destination ? [destination] : [])] : chosen.flatMap((route) => route.lines.flat())
    if (!points.length) return
    const bounds = points.reduce((result, point) => result.extend(point), new maplibregl.LngLatBounds(points[0], points[0]))
    mapRef.current.stop()
    mapRef.current.fitBounds(bounds, {
      padding: 55,
      maxZoom: 17,
      duration: publicView && fitKey > 0 ? 1800 : 0,
      easing: (progress) => progress * progress * (3 - 2 * progress),
    })
  }, [ready, fitKey, fitRouteId, fitSource, publicView, tripPath, userLocation, destination])
  useEffect(() => {
    if (!ready) return
    const route = routes.find((route) => route.id === selectedId && route.visible)
    const markers = (tripPath ? [tripPath] : route?.lines || []).flatMap((line, part) => {
      if (line.length < 2) return []
      return [line[0], line[line.length - 1]].map((point, end) => {
        const label = tripPath ? (end ? 'Closest route point to destination' : 'Closest route point to you') : `${end ? 'End' : 'Start'}${route.lines.length > 1 ? ` · part ${part + 1}` : ''}`
        const element = document.createElement('button')
        element.type = 'button'
        element.className = `route-endpoint${end ? ' is-end' : ''}`
        element.textContent = label
        element.setAttribute('aria-label', `${route?.name || 'Suggested route'}: ${label}`)
        return new maplibregl.Marker({ element, anchor: 'bottom' }).setLngLat(point)
          .setPopup(new maplibregl.Popup({ offset: 20 }).setText(`${route?.name || 'Suggested route'} — ${label} (${point[1].toFixed(5)}, ${point[0].toFixed(5)})`)).addTo(mapRef.current)
      })
    })
    return () => markers.forEach((marker) => marker.remove())
  }, [ready, routes, selectedId, tripPath])
  useEffect(() => {
    if (!ready) return
    const markers = [[userLocation, 'Your location', 'trip-location'], [destination, 'Destination', 'trip-destination']].filter(([point]) => point).map(([point, label, className]) => {
      const element = document.createElement('button')
      element.type = 'button'
      element.className = `route-endpoint ${className}`
      element.textContent = label
      element.setAttribute('aria-label', label)
      return new maplibregl.Marker({ element, anchor: 'bottom' }).setLngLat(point)
        .setPopup(new maplibregl.Popup({ offset: 20 }).setText(`${label}: ${point[1].toFixed(5)}, ${point[0].toFixed(5)}`)).addTo(mapRef.current)
    })
    return () => markers.forEach((marker) => marker.remove())
  }, [ready, userLocation, destination])
  useEffect(() => {
    if (!ready || !focusPoint) return
    mapRef.current.flyTo({ center: focusPoint.coordinates, zoom: 14, duration: 1800 })
  }, [ready, focusPoint])
  useEffect(() => {
    if (!ready || !editable) return
    const route = routes.find((route) => route.id === selectedId && route.visible && route.kind === 'proposed')
    const points = route?.lines[selectedPart] || []
    const markers = (points.length <= 400 ? points : []).map((point, index) => {
      const element = document.createElement('button')
      element.type = 'button'
      element.className = 'gis-vertex'
      element.setAttribute('aria-label', `Move proposed route vertex ${index + 1}`)
      const marker = new maplibregl.Marker({ element, draggable: !drawing }).setLngLat(point).addTo(mapRef.current)
      marker.on('dragend', () => { const position = marker.getLngLat(); callbacks.current.onMoveVertex?.(route.id, selectedPart, index, [position.lng, position.lat]) })
      return marker
    })
    return () => markers.forEach((marker) => marker.remove())
  }, [ready, routes, selectedId, selectedPart, editable, drawing])
  return <div className="gis-map route-planning-map">
    <div ref={container} className="gis-map-canvas" aria-label={publicView ? 'Transport route map with selectable route lines' : 'Existing and proposed route comparison map'} />
    {error && <p className="gis-map-error" role="alert">{error}</p>}
    <div className="gis-map-toolbar">{!publicView && <label><input type="checkbox" checked={showShared} onChange={(event) => setShowShared(event.target.checked)} />Highlight shared sections</label>}<label>Basemap<select value={basemap} onChange={(event) => setBasemap(event.target.value)}><option value="street">Street</option>{satelliteTiles && satelliteAttribution && <option value="satellite">Satellite</option>}</select></label></div>
    {publicView ? <div className="gis-map-legend"><span>Click a route line or layer to highlight it.</span><span>Green: route start · Red: route end</span>{tripPath && <span>Purple dashes: straight-line connections to your pins</span>}</div> : <div className="planning-map-legend"><span><i className="planning-existing-key" />Existing / reference</span><span><i className="planning-proposed-key" />Proposed route</span><span><i className="planning-shared-key" />2 routes</span><span><i className="planning-shared-three-key" />3–4 routes</span><span><i className="planning-shared-five-key" />5+ routes</span></div>}
    {tileError && <p className="gis-map-tile-note">Some basemap tiles could not load. Check your connection.</p>}
  </div>
}
