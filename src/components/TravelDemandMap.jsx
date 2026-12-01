import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { basemapStyle } from '../lib/mapStyle.js'
import { demandSelectionRows, demandColor, tripNumber, estimateTrips } from '../lib/travelDemand.js'
import 'maplibre-gl/dist/maplibre-gl.css'

maplibregl.setWorkerUrl(workerUrl)

export default function TravelDemandMap({ data, barangays, rows, measure, showFlows, routeOverlays, showPuj, direction, labels, selected, onSelect, onBarangay, fitKey }) {
  const container = useRef(null)
  const mapRef = useRef(null)
  const callback = useRef(onBarangay)
  const [ready, setReady] = useState(false)
  const [mapInstance, setMapInstance] = useState(null)
  const [viewport, setViewport] = useState(0)
  const [error, setError] = useState('')
  const [tileError, setTileError] = useState(false)
  useEffect(() => { callback.current = onBarangay }, [onBarangay])
  useEffect(() => {
    let map
    let active = true
    let frame
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (active) setViewport((value) => value + 1) }) }
    try {
      map = new maplibregl.Map({ container: container.current, style: basemapStyle(), center: data.locations.Agao, zoom: 13, attributionControl: { compact: true } })
      mapRef.current = map
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      map.addControl(new maplibregl.FullscreenControl({ container: container.current.parentElement }), 'top-right')
      map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')
      map.on('error', () => { if (active) setTileError(true) })
      map.on('move', update)
      map.once('style.load', () => {
        if (!active) return
        map.setPaintProperty('street', 'raster-saturation', -0.85)
        map.setPaintProperty('street', 'raster-opacity', 0.62)
        map.addSource('td-boundaries', { type: 'geojson', data: data.boundaries })
        map.addLayer({ id: 'td-boundary-fill', type: 'fill', source: 'td-boundaries', paint: { 'fill-color': '#187d88', 'fill-opacity': 0.025 } })
        map.addLayer({ id: 'td-boundary-line', type: 'line', source: 'td-boundaries', paint: { 'line-color': '#6a9297', 'line-width': 1, 'line-opacity': 0.38 } })
        map.addLayer({ id: 'td-active-boundary', type: 'fill', source: 'td-boundaries', filter: ['==', ['get', 'name'], ''], paint: { 'fill-color': '#138b9c', 'fill-opacity': 0.24 } })
        map.addSource('td-puj-routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
        map.addLayer({ id: 'td-puj-halo', type: 'line', source: 'td-puj-routes', paint: { 'line-color': '#ffffff', 'line-width': 6, 'line-opacity': 0.8 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addLayer({ id: 'td-puj-lines', type: 'line', source: 'td-puj-routes', paint: { 'line-color': ['get', 'color'], 'line-width': 3.2, 'line-opacity': 0.88 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        map.addSource('td-points', { type: 'geojson', data: { type: 'FeatureCollection', features: Object.entries(data.locations).map(([name, coordinates]) => ({ type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates } })) } })
        map.addLayer({ id: 'td-point-hit', type: 'circle', source: 'td-points', paint: { 'circle-radius': 13, 'circle-opacity': 0 } })
        map.addLayer({ id: 'td-points', type: 'circle', source: 'td-points', paint: { 'circle-radius': 4, 'circle-color': '#667f8b', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5 } })
        map.on('click', (event) => {
          const point = map.queryRenderedFeatures(event.point, { layers: ['td-point-hit'] })[0]
          const boundary = map.queryRenderedFeatures(event.point, { layers: ['td-boundary-fill'] })[0]
          const route = map.queryRenderedFeatures(event.point, { layers: ['td-puj-lines'] })[0]
          if (!point && route) {
            new maplibregl.Popup().setLngLat(event.lngLat).setText(`${route.properties.name} · ${route.properties.source}`).addTo(map)
            return
          }
          const feature = point || boundary
          if (feature) callback.current(feature.properties.name)
        })
        for (const layer of ['td-point-hit', 'td-boundary-fill']) {
          map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer' })
          map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = '' })
        }
        setMapInstance(map)
        setReady(true)
        update()
      })
    } catch {
      queueMicrotask(() => { if (active) setError('This map needs WebGL. Enable hardware acceleration or use Table view to explore every connection.') })
    }
    const observer = new ResizeObserver(() => { map?.resize(); update() })
    observer.observe(container.current)
    return () => { active = false; cancelAnimationFrame(frame); observer.disconnect(); mapRef.current = null; map?.remove() }
  }, [data])
  useEffect(() => {
    if (!ready) return
    const map = mapRef.current
    map.setFilter('td-active-boundary', ['in', ['get', 'name'], ['literal', barangays]])
    map.setFilter('td-points', ['!', ['in', ['get', 'name'], ['literal', barangays]]])
    const points = showFlows ? [
      ...barangays.map((name) => data.locations[name]),
      ...demandSelectionRows(data, barangays, direction).filter((row) => row.count > 0 && row.location).map((row) => row.location),
    ] : []
    if (showPuj) for (const route of routeOverlays.filter((item) => item.visible)) for (const line of route.lines) points.push(...line)
    if (!points.length) return
    const bounds = points.reduce((result, point) => result.extend(point), new maplibregl.LngLatBounds(points[0], points[0]))
    map.fitBounds(bounds, { padding: { top: 80, bottom: 85, left: 70, right: 75 }, maxZoom: 14.5, duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650 })
  }, [ready, barangays, data, direction, fitKey, showFlows, showPuj, routeOverlays])
  useEffect(() => {
    if (!ready) return
    mapRef.current.getSource('td-puj-routes').setData({ type: 'FeatureCollection', features: showPuj ? routeOverlays.filter((route) => route.visible).flatMap((route) => route.lines.map((line) => ({ type: 'Feature', properties: { name: route.name, color: route.color, source: route.source }, geometry: { type: 'LineString', coordinates: line } }))) : [] })
  }, [ready, showPuj, routeOverlays])
  const tripUnit = measure === 'estimated' ? 'estimated trips' : 'surveyed trips'
  const countLabel = (count) => count == null ? 'Not recorded' : `${tripNumber(count)}${measure === 'estimated' ? ' est.' : ''}`
  const map = mapInstance
  const homes = ready && viewport >= 0 && map && showFlows ? barangays.map((name) => {
    const surveyedInternal = data.matrix[data.origins.indexOf(name)][data.destinations.indexOf(name)]
    const internal = measure === 'estimated' ? estimateTrips(surveyedInternal) : surveyedInternal
    return { name, point: map.project(data.locations[name]), internal, id: `${name}→${name}`, color: demandColor(data, name) }
  }) : []
  const flows = ready && map && showFlows ? rows.filter((row) => !row.internal && row.count > 0 && row.location).map((row) => {
    const end = map.project(row.location)
    const start = map.project(data.locations[row.origin])
    const finish = map.project(data.locations[row.destination])
    const dx = finish.x - start.x; const dy = finish.y - start.y
    const control = { x: (start.x + finish.x) / 2 - dy * 0.13, y: (start.y + finish.y) / 2 + dx * 0.13 }
    const t = 0.78
    const arrow = { x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * control.x + t ** 2 * finish.x, y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * control.y + t ** 2 * finish.y }
    const angle = Math.atan2((1 - t) * (control.y - start.y) + t * (finish.y - control.y), (1 - t) * (control.x - start.x) + t * (finish.x - control.x)) * 180 / Math.PI
    return { ...row, displayCount: countLabel(row.count), end, arrow, angle, color: demandColor(data, row.focus), path: `M${start.x},${start.y} Q${control.x},${control.y} ${finish.x},${finish.y}` }
  }) : []
  const max = Math.max(1, ...flows.map((flow) => flow.count))
  const occupied = homes.length === 1 ? homes.map(({ point }) => ({ x: point.x - 90, y: point.y - 70, w: 180, h: 155 })) : []
  function placeBox(point, w, h) {
    const candidates = [[12, -30], [12, 8], [-w - 12, -30], [-w - 12, 8], [-w / 2, -52], [-w / 2, 28]]
    const box = candidates.map(([dx, dy]) => ({ x: point.x + dx, y: point.y + dy, w, h })).find((b) => b.x > 8 && b.y > 6 && b.x + w < map.getContainer().clientWidth - 8 && b.y + h < map.getContainer().clientHeight - 35 && !occupied.some((a) => b.x < a.x + a.w + 4 && b.x + b.w + 4 > a.x && b.y < a.y + a.h + 4 && b.y + b.h + 4 > a.y))
    if (box) occupied.push(box)
    return box
  }
  const homeLabels = homes.length > 1 && labels ? homes.map((home) => ({ ...home, box: placeBox(home.point, (home.name.length + countLabel(home.internal).length) * 6.2 + 35, 25) })) : []
  const placed = labels ? [...flows].sort((a, b) => Number(b.id === selected) - Number(a.id === selected) || b.count - a.count).slice(0, 80).map((flow) => {
    const text = barangays.length > 1 ? `${flow.origin} → ${flow.destination}` : flow.name
    return { ...flow, text, box: placeBox(flow.end, text.length * 6.2 + flow.displayCount.length * 7 + 38, 25) }
  }) : []
  const endpoints = [...new Map(flows.map((flow) => [flow.name, flow])).values()].filter((flow) => !barangays.includes(flow.name))
  const outside = showFlows ? rows.filter((row) => !row.location && row.count > 0).reduce((sum, row) => sum + row.count, 0) : 0
  function activate(event, id) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(id) } }
  return <div className="td-map-surface"><div ref={container} className="td-map-canvas" aria-label={`Interactive ${direction} flow map for ${barangays.length} barangays`} />
    {ready && showFlows && <svg className="td-flow-overlay" aria-label={`${flows.length} geographic connections; use Table view for every count`}>
      <defs><filter id="td-label-shadow" x="-30%" y="-40%" width="160%" height="180%"><feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#153b48" floodOpacity="0.12" /></filter></defs>
      {flows.map((flow) => <g key={flow.id} data-barangay={flow.name} data-surveyed={flow.surveyedCount} data-estimated={flow.estimatedCount} data-displayed={flow.count} className={`td-flow${selected && selected !== flow.id ? ' is-muted' : ''}`}><path d={flow.path} fill="none" stroke="white" strokeWidth={4 + Math.sqrt(flow.count / max) * 6} strokeOpacity={barangays.length > 4 ? 0.48 : 0.85} /><path d={flow.path} fill="none" stroke={flow.color} strokeWidth={1 + Math.sqrt(flow.count / max) * 6} strokeOpacity={barangays.length > 4 ? 0.48 : 0.85} /><path className="td-flow-hit" d={flow.path} fill="none" stroke="transparent" strokeWidth="18" onClick={() => onSelect(flow.id)} /><path d="M-6,-4 L3,0 L-6,4 Z" transform={`translate(${flow.arrow.x},${flow.arrow.y}) rotate(${flow.angle})`} fill={flow.color} pointerEvents="none" /></g>)}
      {endpoints.map((flow) => <circle key={flow.id} data-barangay={flow.name} cx={flow.end.x} cy={flow.end.y} r={selected === flow.id ? 7 : 5} fill="#edaa6f" stroke="#fff" strokeWidth="2" className="td-click-target td-destination-point" onClick={() => onBarangay(flow.name)}><title>Explore {flow.name}</title></circle>)}
      {labels && placed.filter((flow) => flow.box).map((flow) => <g key={flow.id} className="td-flow-label td-click-target" transform={`translate(${flow.box.x},${flow.box.y})`} onClick={() => onSelect(flow.id)} onKeyDown={(event) => activate(event, flow.id)} role="button" tabIndex="0" aria-label={`${flow.origin} to ${flow.destination}: ${tripNumber(flow.count)} ${tripUnit}`}><rect width={flow.box.w} height="25" rx="7" fill={selected === flow.id ? '#fff1df' : '#fff'} filter="url(#td-label-shadow)" /><text x="9" y="16">{flow.text}</text><rect x={flow.box.w - flow.displayCount.length * 7 - 18} y="3" width={flow.displayCount.length * 7 + 14} height="19" rx="4" fill="#fae6ce" /><text x={flow.box.w - 10} y="16" textAnchor="end" className="td-label-count">{flow.displayCount}</text></g>)}
      {homes.map((home) => <g key={home.name} transform={`translate(${home.point.x},${home.point.y})`} className="td-home td-click-target" onClick={() => onSelect(home.id)} onKeyDown={(event) => activate(event, home.id)} role="button" tabIndex="0" aria-label={`${home.name}: ${tripNumber(home.internal)} internal ${tripUnit}`}>
        <title>{home.name}: {tripNumber(home.internal)} internal {tripUnit}</title>
        <circle r={barangays.length > 1 ? 12 : 22 + Math.min(24, Math.sqrt(home.internal ?? 0) * 2)} fill={home.color} fillOpacity="0.14" stroke={home.color} strokeOpacity="0.28" pointerEvents="none" />
        {home.internal > 0 && <g transform={barangays.length > 1 ? 'scale(0.45)' : undefined} pointerEvents="none"><path d="M-6,-9 C-60,-82 62,-82 10,-9" fill="none" stroke={home.color} strokeWidth="3" /><path d="M7,-19 L10,-8 L18,-16" fill="none" stroke={home.color} strokeWidth="2.5" /></g>}
        <circle r={barangays.length > 1 ? 6 : 11} fill={home.color} stroke="white" strokeWidth="2.5" onClick={(event) => { event.stopPropagation(); onBarangay(home.name) }} /><circle r="2" fill="white" pointerEvents="none" />
        {homes.length === 1 && labels && <><rect x="-86" y="22" width="172" height="53" rx="9" fill="#fff" filter="url(#td-label-shadow)" /><text textAnchor="middle" y="43" className="td-home-name">{home.name}</text><text textAnchor="middle" y="62" className="td-home-count">↻ {tripNumber(home.internal)} {home.internal == null ? '' : measure === 'estimated' ? 'est. internal trips' : 'internal trips'}</text></>}
      </g>)}
      {homeLabels.filter((home) => home.box).map((home) => <g key={home.name} className="td-flow-label td-click-target" transform={`translate(${home.box.x},${home.box.y})`} onClick={() => onSelect(home.id)} onKeyDown={(event) => activate(event, home.id)} role="button" tabIndex="0" aria-label={`${home.name}: ${tripNumber(home.internal)} internal ${tripUnit}`}><rect width={home.box.w} height="25" rx="7" fill="#fff" filter="url(#td-label-shadow)" /><text x="8" y="16">{home.name} ↻ {countLabel(home.internal)}</text></g>)}
    </svg>}
    {!ready && !error && <div className="td-map-status" role="status">Loading barangay map…</div>}
    {error && <div className="td-map-status" role="alert">{error}</div>}
    {tileError && !error && <div className="td-tile-error" role="status">Some map tiles could not load. Barangay boundaries and recorded flows remain available.</div>}
    {outside > 0 && <div className="td-outside-note">↗ Outside Butuan: {tripNumber(outside)} {tripUnit} · no mapped endpoint</div>}
  </div>
}
