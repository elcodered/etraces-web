import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import './InteractiveRouteMap.css'
import { basemapStyle, satelliteTiles, satelliteAttribution } from '../lib/mapStyle.js'

maplibregl.setWorkerUrl(workerUrl)

const empty = { type: 'FeatureCollection', features: [] }

function partialLine(coordinates, progress) {
  if (coordinates.length < 2 || progress >= 1) return coordinates
  const lengths = coordinates.slice(1).map((point, index) => Math.hypot(point[0] - coordinates[index][0], point[1] - coordinates[index][1]))
  const target = lengths.reduce((sum, length) => sum + length, 0) * progress
  const result = [coordinates[0]]
  let length = 0
  for (let i = 0; i < lengths.length; i++) {
    if (length + lengths[i] >= target) {
      const fraction = lengths[i] ? (target - length) / lengths[i] : 0
      result.push(coordinates[i].map((value, axis) => value + (coordinates[i + 1][axis] - value) * fraction))
      break
    }
    length += lengths[i]
    result.push(coordinates[i + 1])
  }
  return result.length >= 2 ? result : [coordinates[0], coordinates[0]]
}

export default function InteractiveRouteMap({ geometry = empty, compact = false, draft = false, fitKey, selectedFeature = -1, editable = false, onMapClick, onSelectFeature, onMoveVertex, imageOverlay }) {
  const container = useRef(null)
  const mapRef = useRef(null)
  const callbacks = useRef({ onMapClick, onSelectFeature, onMoveVertex })
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [tileError, setTileError] = useState(false)
  const [replay, setReplay] = useState(0)
  const [visibility, setVisibility] = useState({ main: true, benefiting: true, markers: true, boundary: true, image: true })
  const [basemap, setBasemap] = useState('street')
  useEffect(() => { callbacks.current = { onMapClick, onSelectFeature, onMoveVertex } }, [onMapClick, onSelectFeature, onMoveVertex])

  useEffect(() => {
    let map
    try {
      map = new maplibregl.Map({ container: container.current, style: basemapStyle(), center: [0, 0], zoom: 1, attributionControl: { compact: true }, canvasContextAttributes: { preserveDrawingBuffer: true } })
      mapRef.current = map
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      if (!compact) map.addControl(new maplibregl.FullscreenControl(), 'top-right')
      map.on('error', (event) => {
        if (['street', 'satellite'].includes(event.sourceId) || /tile\.openstreetmap\.org/.test(event.error?.message || '')) setTileError(true)
        else setError('The route map could not be rendered. Reload this page to try again.')
      })
      map.on('load', () => {
        map.addSource('routes', { type: 'geojson', data: empty })
        map.addSource('animated-route', { type: 'geojson', data: empty })
        map.addLayer({ id: 'boundary', type: 'fill', source: 'routes', filter: ['==', ['get', 'layer'], 'boundary'], paint: { 'fill-color': '#589c74', 'fill-opacity': 0.15, 'fill-outline-color': '#287e50' } })
        map.addLayer({ id: 'benefiting', type: 'line', source: 'routes', filter: ['==', ['get', 'layer'], 'benefiting'], paint: { 'line-color': '#ed6739', 'line-width': compact ? 3 : 4, 'line-opacity': 0.85 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'main-halo', type: 'line', source: 'animated-route', paint: { 'line-color': '#ffffff', 'line-width': compact ? 7 : 9 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'main', type: 'line', source: 'animated-route', paint: { 'line-color': '#147ee8', 'line-width': compact ? 4 : 5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'main-select', type: 'line', source: 'routes', filter: ['==', ['get', 'layer'], 'main'], paint: { 'line-color': '#147ee8', 'line-width': 16, 'line-opacity': 0 } })
        map.addLayer({ id: 'markers', type: 'circle', source: 'routes', filter: ['in', ['get', 'layer'], ['literal', ['origin', 'destination', 'landmark']]], paint: { 'circle-radius': compact ? 5 : 7, 'circle-color': ['match', ['get', 'layer'], 'origin', '#16866d', 'destination', '#b83850', '#8764cc'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } })
        map.on('click', (event) => {
          if (callbacks.current.onMapClick?.([event.lngLat.lng, event.lngLat.lat])) return
          const features = map.queryRenderedFeatures(event.point, { layers: ['main-select', 'benefiting', 'markers', 'boundary'] })
          if (features.length) callbacks.current.onSelectFeature?.(Number(features[0].id))
        })
        map.on('click', 'markers', (event) => {
          const feature = event.features?.[0]
          if (feature && !callbacks.current.onMapClick) new maplibregl.Popup({ closeButton: true }).setLngLat(feature.geometry.coordinates).setText(feature.properties.label || feature.properties.layer).addTo(map)
        })
        map.on('mouseenter', 'markers', () => { map.getCanvas().style.cursor = 'pointer' })
        map.on('mouseleave', 'markers', () => { map.getCanvas().style.cursor = '' })
        setReady(true)
      })
    } catch {
      setError('Interactive maps need WebGL. Enable hardware acceleration or try another browser.')
    }
    const observer = new ResizeObserver(() => map?.resize())
    if (container.current) observer.observe(container.current)
    return () => { observer.disconnect(); mapRef.current = null; map?.remove() }
  }, [compact])

  useEffect(() => {
    if (!ready) return
    mapRef.current.getSource('routes').setData({ ...geometry, features: geometry.features.map((feature, index) => ({ ...feature, id: index })) })
  }, [ready, geometry])

  useEffect(() => {
    if (!ready) return
    const positions = geometry.features.flatMap((feature) => feature.geometry.type === 'Point' ? [feature.geometry.coordinates] : feature.geometry.type === 'Polygon' ? feature.geometry.coordinates.flat() : feature.geometry.coordinates)
    if (!positions.length) return
    const bounds = positions.reduce((result, position) => result.extend(position), new maplibregl.LngLatBounds(positions[0], positions[0]))
    mapRef.current.fitBounds(bounds, { padding: compact ? 28 : 55, maxZoom: 17, duration: 0 })
    // Fit on revision changes, preserving the administrator's zoom during editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitKey])

  useEffect(() => {
    if (!ready) return
    const map = mapRef.current
    const main = geometry.features.filter((feature) => feature.properties.layer === 'main')
    let frame
    let vehicle
    if (!compact && main.length && !editable) {
      const element = document.createElement('span')
      element.className = 'gis-vehicle'
      element.textContent = '➤'
      element.title = 'Route animation'
      vehicle = new maplibregl.Marker({ element }).setLngLat(main[0].geometry.coordinates[0]).addTo(map)
    }
    const start = performance.now()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || editable
    function animate(now) {
      const progress = reduced ? 1 : Math.min(1, (now - start) / 3500)
      const features = main.map((feature) => ({ ...feature, geometry: { type: 'LineString', coordinates: partialLine(feature.geometry.coordinates, progress) } }))
      map.getSource('animated-route').setData({ type: 'FeatureCollection', features })
      const path = features[0]?.geometry.coordinates
      if (path?.length) vehicle?.setLngLat(path[path.length - 1])
      if (progress < 1) frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => { cancelAnimationFrame(frame); vehicle?.remove() }
  }, [ready, geometry, replay, compact, editable])

  useEffect(() => {
    if (!ready) return
    const markers = []
    const feature = geometry.features[selectedFeature]
    if (editable && feature && feature.geometry.type !== 'Polygon') {
      const coordinates = feature.geometry.type === 'Point' ? [feature.geometry.coordinates] : feature.geometry.coordinates
      coordinates.forEach((point, index) => {
        const element = document.createElement('button')
        element.className = 'gis-vertex'
        element.type = 'button'
        element.setAttribute('aria-label', `Move vertex ${index + 1}`)
        const marker = new maplibregl.Marker({ element, draggable: true }).setLngLat(point).addTo(mapRef.current)
        marker.on('dragend', () => { const point = marker.getLngLat(); callbacks.current.onMoveVertex?.(selectedFeature, index, [point.lng, point.lat]) })
        markers.push(marker)
      })
    }
    return () => markers.forEach((marker) => marker.remove())
  }, [ready, geometry, selectedFeature, editable])

  useEffect(() => {
    if (!ready) return
    const map = mapRef.current
    if (imageOverlay?.url && imageOverlay?.corners) {
      if (map.getSource('original-png')) {
        map.getSource('original-png').updateImage({ url: imageOverlay.url, coordinates: imageOverlay.corners })
      } else {
        map.addSource('original-png', { type: 'image', url: imageOverlay.url, coordinates: imageOverlay.corners })
        map.addLayer({ id: 'image', type: 'raster', source: 'original-png', paint: { 'raster-opacity': 0.5 } }, 'boundary')
      }
    } else if (map.getSource('original-png')) {
      map.removeLayer('image')
      map.removeSource('original-png')
    }
  }, [ready, imageOverlay])

  useEffect(() => {
    if (!ready) return
    const map = mapRef.current
    for (const [layer, visible] of Object.entries(visibility)) {
      for (const id of layer === 'main' ? ['main', 'main-halo'] : [layer]) {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none')
      }
    }
    map.setLayoutProperty('street', 'visibility', basemap === 'street' ? 'visible' : 'none')
    if (map.getLayer('satellite')) map.setLayoutProperty('satellite', 'visibility', basemap === 'satellite' ? 'visible' : 'none')
  }, [ready, visibility, basemap, imageOverlay])

  return <div className={`gis-map${compact ? ' gis-map-compact' : ''}`}>
    {draft && <span className="gis-draft-badge">Draft preview · not published</span>}
    <div ref={container} className="gis-map-canvas" aria-label="Interactive route map" />
    {error && <p className="gis-map-error" role="alert">{error}</p>}
    {!compact && <div className="gis-map-toolbar">
      <button type="button" onClick={() => setReplay((value) => value + 1)}>Replay route</button>
      <label>Basemap <select aria-label="Basemap" value={basemap} onChange={(event) => setBasemap(event.target.value)}><option value="street">Street</option>{satelliteTiles && satelliteAttribution && <option value="satellite">Satellite</option>}</select></label>
      <details><summary>Map layers</summary><div>{[['main', 'Authorized route'], ['benefiting', 'Benefiting roads'], ['markers', 'Route markers'], ['boundary', 'Boundaries'], ...(imageOverlay ? [['image', 'Original PNG overlay']] : [])].map(([key, label]) => <label key={key}><input type="checkbox" checked={visibility[key]} onChange={(event) => setVisibility((value) => ({ ...value, [key]: event.target.checked }))} />{label}</label>)}</div></details>
    </div>}
    <div className="gis-map-legend"><span><i className="gis-legend-main" />Authorized route</span><span><i className="gis-legend-benefiting" />Benefiting roads</span><span><i className="gis-legend-origin" />Origin</span><span><i className="gis-legend-destination" />Destination</span></div>
    {tileError && <p className="gis-map-tile-note" role="status">Some basemap tiles could not load. Route geometry is still shown; check your connection.</p>}
  </div>
}
