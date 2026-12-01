import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { copyGeometry, emptyGeometry, joinLines, reverseLine, splitLine, validateImportedGeometry } from '../lib/gisEditing.js'

const InteractiveRouteMap = lazy(() => import('./InteractiveRouteMap.jsx'))
const statusLabel = (status) => status.replaceAll('_', ' ')

export default function GisRouteEditor({ revision, permissions, busy, onSave, onAction }) {
  const [history, setHistory] = useState([revision.geometry || emptyGeometry()])
  const [cursor, setCursor] = useState(0)
  const geometry = history[cursor]
  const [points, setPoints] = useState(revision.control_points || [])
  const [settings, setSettings] = useState(revision.settings || {})
  const [verified, setVerified] = useState(revision.alignment_verified || false)
  const [dirty, setDirty] = useState(false)
  const [selected, setSelected] = useState(-1)
  const [selectedVertex, setSelectedVertex] = useState(0)
  const [joinTarget, setJoinTarget] = useState('')
  const [tool, setTool] = useState('select')
  const [drawing, setDrawing] = useState(-1)
  const [imageTool, setImageTool] = useState('control')
  const [controlIndex, setControlIndex] = useState(-1)
  const [localError, setLocalError] = useState('')
  const [reviewNotes, setReviewNotes] = useState('')
  const [showOverlay, setShowOverlay] = useState(false)
  const cropStart = useRef(null)
  const [cropPreview, setCropPreview] = useState(null)
  const [tab, setTab] = useState('editor')
  const readOnly = !permissions.edit || busy || revision.status === 'processing'
  const payload = () => ({ geometry, control_points: points.map((point) => Object.fromEntries(Object.entries(point).map(([key, value]) => [key, value === '' ? '' : Number(value)]))), settings, alignment_verified: verified })
  function changed() { setDirty(true); setVerified(false); setLocalError('') }
  function commit(next) { setHistory((items) => [...items.slice(0, cursor + 1), next]); setCursor(cursor + 1); changed() }
  function attempt(work) { try { work(); setLocalError('') } catch (error) { setLocalError(error.message) } }
  function updatePoint(index, key, value) { setPoints((items) => items.map((point, at) => at === index ? { ...point, [key]: value } : point)); changed() }
  function imagePoint(event) {
    const svg = event.currentTarget
    const point = svg.createSVGPoint()
    point.x = event.clientX; point.y = event.clientY
    const mapped = point.matrixTransform(svg.getScreenCTM().inverse())
    return [Math.max(0, Math.min(revision.image_width, Math.round(mapped.x))), Math.max(0, Math.min(revision.image_height, Math.round(mapped.y)))]
  }
  function imageDown(event) {
    if (readOnly) return
    const [x, y] = imagePoint(event)
    if (imageTool === 'crop') { cropStart.current = [x, y]; event.currentTarget.setPointerCapture(event.pointerId); return }
    if (controlIndex >= 0 && controlIndex < points.length) {
      setPoints((items) => items.map((point, index) => index === controlIndex ? { ...point, x, y } : point))
    } else if (points.length < 30) {
      setPoints((items) => [...items, { x, y, lng: '', lat: '' }]); setControlIndex(points.length)
    }
    changed()
  }
  function imageMove(event) {
    if (!cropStart.current) return
    const [x, y] = imagePoint(event)
    const [startX, startY] = cropStart.current
    setCropPreview({ x: Math.min(x, startX), y: Math.min(y, startY), width: Math.abs(x - startX), height: Math.abs(y - startY) })
  }
  function imageUp(event) {
    if (!cropStart.current) return
    const [x, y] = imagePoint(event)
    const [startX, startY] = cropStart.current
    const crop = { x: Math.min(x, startX), y: Math.min(y, startY), width: Math.abs(x - startX), height: Math.abs(y - startY) }
    if (crop.width >= 10 && crop.height >= 10) { setSettings((value) => ({ ...value, crop, crop_confirmed: false })); changed() }
    cropStart.current = null; setCropPreview(null)
  }
  function moveVertex(featureIndex, vertexIndex, position) {
    const next = copyGeometry(geometry)
    const feature = next.features[featureIndex]
    if (feature.geometry.type === 'Point') feature.geometry.coordinates = position
    else feature.geometry.coordinates[vertexIndex] = position
    commit(next)
  }
  function mapClick(position) {
    if (readOnly || tab !== 'editor') return false
    if (tool === 'control') {
      if (controlIndex >= 0 && controlIndex < points.length) { setPoints((items) => items.map((point, index) => index === controlIndex ? { ...point, lng: Number(position[0].toFixed(7)), lat: Number(position[1].toFixed(7)) } : point)); changed() }
      else setLocalError('Select a control point row first, then click its exact known location on the basemap.')
      return true
    }
    if (tool === 'select') return false
    const next = copyGeometry(geometry)
    if (['origin', 'destination', 'landmark'].includes(tool)) {
      if (tool !== 'landmark') next.features = next.features.filter((feature) => feature.properties.layer !== tool)
      next.features.push({ type: 'Feature', properties: { layer: tool, label: tool === 'origin' ? 'Origin' : tool === 'destination' ? 'Destination' : 'Landmark' }, geometry: { type: 'Point', coordinates: position } })
      setSelected(next.features.length - 1); setTool('select'); commit(next)
    } else if (drawing < 0) {
      next.features.push({ type: 'Feature', properties: { layer: tool }, geometry: { type: 'LineString', coordinates: [position] } })
      setDrawing(next.features.length - 1); setSelected(next.features.length - 1); commit(next)
    } else {
      next.features[drawing].geometry.coordinates.push(position); commit(next)
    }
    return true
  }
  function finishDrawing() {
    if (drawing >= 0 && geometry.features[drawing]?.geometry.coordinates.length < 2) {
      const next = copyGeometry(geometry); next.features.splice(drawing, 1); commit(next); setSelected(-1)
    }
    setDrawing(-1); setTool('select')
  }
  async function invoke(action) {
    setLocalError('')
    try {
      if (action === 'save') await onSave(payload())
      else await onAction(action, ['extract', 'align', 'submit'].includes(action) ? payload() : null, reviewNotes)
    } catch { /* The workspace displays the server's validation message. */ }
  }
  const feature = geometry.features[selected]
  const vertices = feature?.geometry.type === 'Point' ? [feature.geometry.coordinates] : feature?.geometry.type === 'LineString' ? feature.geometry.coordinates : []
  const shownCrop = cropPreview || settings.crop
  const pointGeometry = useMemo(() => ({ type: 'FeatureCollection', features: points.filter((point) => point.lng !== '' && point.lat !== '' && Number.isFinite(Number(point.lng)) && Number.isFinite(Number(point.lat))).map((point, index) => ({ type: 'Feature', properties: { layer: 'landmark', label: `Control point ${index + 1}` }, geometry: { type: 'Point', coordinates: [Number(point.lng), Number(point.lat)] } })) }), [points])
  const displayGeometry = useMemo(() => geometry.features.length ? { ...geometry, features: geometry.features.filter((feature) => feature.geometry.type !== 'LineString' || feature.geometry.coordinates.length >= 2) } : pointGeometry, [geometry, pointGeometry])
  const overlay = useMemo(() => showOverlay && revision.transform ? { url: revision.image_url, corners: revision.transform.image_corners } : undefined, [showOverlay, revision.image_url, revision.transform])

  return <div className="gis-editor">
    <div className="gis-section-heading"><div><h3>GIS editor <span className={`gis-status gis-status-${revision.status}`}>{statusLabel(revision.status)}</span></h3><p>Revision #{revision.id} · {revision.original_name}{dirty ? ' · Unsaved changes' : ''}</p></div><div className="gis-actions"><button type="button" aria-pressed={tab === 'editor'} onClick={() => setTab('editor')}>Edit &amp; georeference</button><button type="button" aria-pressed={tab === 'preview'} disabled={drawing >= 0} onClick={() => setTab('preview')}>Preview &amp; publish</button></div></div>
    {revision.processing_error && <p className="gis-feedback gis-feedback-error" role="alert">{revision.processing_error}</p>}
    {revision.review_notes && <p className="gis-feedback">Reviewer comments: {revision.review_notes}</p>}
    {revision.status === 'processing' && <p className="gis-feedback" role="status">Extracting route pixels in the background… You can leave this page and reopen the draft later.</p>}
    {localError && <p className="gis-feedback gis-feedback-error" role="alert">{localError}</p>}
    {tab === 'editor' && <>
      <div className="gis-editor-columns">
        <section className="gis-editor-pane" aria-label="PNG crop and pixel paths"><h4>1. Isolate the map area</h4><p>Exclude legends, titles, scale bars, and logos. Drag a crop or enter its pixel bounds. Then choose control points on known landmarks.</p><div className="gis-actions"><button type="button" disabled={readOnly} aria-pressed={imageTool === 'crop'} onClick={() => setImageTool('crop')}>Draw map crop</button><button type="button" disabled={readOnly} aria-pressed={imageTool === 'control'} onClick={() => setImageTool('control')}>Pick image control point</button></div>
          <p>{settings.crop_source === 'detected_frame' ? 'A possible map frame was detected. Check and correct this suggested crop before extraction.' : 'Define the map crop manually; an unambiguous map frame was not detected.'}</p><div className="gis-png-view"><svg viewBox={`0 0 ${revision.image_width} ${revision.image_height}`} role="img" aria-label="Original PNG with map crop, extracted paths, and control points" onPointerDown={imageDown} onPointerMove={imageMove} onPointerUp={imageUp} onPointerCancel={() => { cropStart.current = null; setCropPreview(null) }}><image href={revision.image_url} width={revision.image_width} height={revision.image_height} />{['main', 'benefiting'].flatMap((layer) => (revision.pixel_paths?.[layer] || []).map((path, index) => <polyline key={`${layer}-${index}`} points={path.map((point) => point.join(',')).join(' ')} fill="none" stroke={layer === 'main' ? '#00a3ff' : '#ff6b20'} strokeWidth={Math.max(2, revision.image_width / 350)} />))}{shownCrop && <rect {...shownCrop} className="gis-crop-box" strokeWidth={revision.image_width / 300} />}{points.map((point, index) => point.x !== '' && point.y !== '' && <g key={index}><circle cx={point.x} cy={point.y} r={revision.image_width / 65} fill={index === controlIndex ? '#e44c88' : '#1777ce'} stroke="white" strokeWidth={revision.image_width / 500} /><text x={point.x} y={Number(point.y) + revision.image_width / 190} textAnchor="middle" fill="white" fontSize={revision.image_width / 65}>{index + 1}</text></g>)}</svg></div>
          <div className="gis-crop-fields">{['x', 'y', 'width', 'height'].map((key) => <label key={key}>{key}<input aria-label={`Crop ${key}`} type="number" min="0" disabled={readOnly} value={settings.crop?.[key] ?? ''} onChange={(event) => { setSettings((value) => ({ ...value, crop: { ...value.crop, [key]: Number(event.target.value) }, crop_confirmed: false })); changed() }} /></label>)}</div>
          <label className="gis-check"><input type="checkbox" checked={Boolean(settings.crop_confirmed)} disabled={readOnly} onChange={(event) => { setSettings((value) => ({ ...value, crop_confirmed: event.target.checked })); changed() }} />I checked that the crop excludes legends, labels outside the map, and page decorations.</label>
          <details className="gis-thresholds"><summary>Adjust route color detection (HSV)</summary>{[['main', 'Blue authorized route', 185, 265], ['benefiting', 'Red / orange benefiting roads', 345, 65]].map(([layer, label, hueMin, hueMax]) => <fieldset key={layer} disabled={readOnly}><legend>{label}</legend>{[['hue_min', 'Hue start', hueMin, 360, 1], ['hue_max', 'Hue end', hueMax, 360, 1], ['saturation_min', 'Min. saturation', 0.45, 1, 0.05], ['value_min', 'Min. brightness', 0.3, 1, 0.05]].map(([key, label, fallback, max, step]) => <label key={key}>{label}<input type="number" min="0" max={max} step={step} value={settings[layer]?.[key] ?? fallback} onChange={(event) => { setSettings((value) => ({ ...value, [layer]: { ...value[layer], [key]: Number(event.target.value) } })); changed() }} /></label>)}</fieldset>)}<p>Hue uses degrees 0–360. A start above the end wraps through red at 0°. Extraction results always require manual review.</p></details>
          <button type="button" className="dash-button dash-primary" disabled={readOnly || !settings.crop_confirmed || drawing >= 0} onClick={() => invoke('extract')}>Extract route lines</button>
          {revision.pixel_paths && <p>{revision.pixel_paths.main?.length || 0} blue segments · {revision.pixel_paths.benefiting?.length || 0} benefiting segments detected. Separate segments are preserved.</p>}
        </section>
        <section className="gis-editor-pane" aria-label="Georeferencing control points"><h4>2. Align to real coordinates</h4><p>Add at least four non-collinear control points spread across the map. Enter known WGS84 longitude / latitude or pick the corresponding exact basemap location. Coordinates are never inferred from route names.</p><div className="gis-actions"><button type="button" disabled={readOnly || points.length >= 30} onClick={() => { setPoints((items) => [...items, { x: '', y: '', lng: '', lat: '' }]); setControlIndex(points.length); setImageTool('control'); changed() }}>Add control point</button><button type="button" disabled={readOnly || controlIndex < 0} aria-pressed={tool === 'control'} onClick={() => setTool('control')}>Pick known basemap location</button></div>
          <div className="gis-control-table"><table><thead><tr><th>Point</th><th>Image X</th><th>Image Y</th><th>Longitude</th><th>Latitude</th><th>Error (m)</th><th /></tr></thead><tbody>{points.map((point, index) => <tr key={index} className={controlIndex === index ? 'gis-row-selected' : undefined}><td><button type="button" disabled={readOnly} aria-pressed={controlIndex === index} onClick={() => setControlIndex(index)}>{index + 1}</button></td>{['x', 'y', 'lng', 'lat'].map((key) => <td key={key}><input aria-label={`Control point ${index + 1} ${key}`} type="number" step={key === 'x' || key === 'y' ? 1 : 0.000001} disabled={readOnly} value={point[key]} onChange={(event) => updatePoint(index, key, event.target.value)} /></td>)}<td>{!dirty && revision.transform?.residuals_m?.[index] !== undefined ? revision.transform.residuals_m[index].toFixed(1) : '—'}</td><td><button type="button" aria-label={`Remove control point ${index + 1}`} disabled={readOnly} onClick={() => { setPoints((items) => items.filter((_, at) => at !== index)); setControlIndex(-1); changed() }}>×</button></td></tr>)}</tbody></table></div>
          <button className="dash-button dash-primary" type="button" disabled={readOnly || points.length < 4 || !revision.pixel_paths || drawing >= 0} onClick={() => invoke('align')}>Calculate alignment &amp; apply to lines</button>
          {revision.transform && <div className="gis-residual"><strong>Affine fit · EPSG:4326</strong><span>RMSE: {revision.transform.rmse_m.toFixed(2)} m · Maximum: {revision.transform.max_error_m.toFixed(2)} m</span><p>Residuals measure control-point consistency, not official geographic accuracy. Manually compare roads, endpoints, and direction with the basemap. Recalculate after changing control points.</p></div>}
          <h4>3. Correct the route geometry</h4><p>Draw a line by clicking successive map positions, then finish it. Select a segment to drag its pink vertices or edit exact coordinates below.</p>
          <div className="gis-actions">{[['select', 'Select / move vertices'], ['main', 'Add main line'], ['benefiting', 'Add benefiting road'], ['origin', 'Set origin'], ['destination', 'Set destination'], ['landmark', 'Add landmark']].map(([id, label]) => <button key={id} type="button" disabled={readOnly || drawing >= 0} aria-pressed={tool === id} onClick={() => setTool(id)}>{label}</button>)}{drawing >= 0 && <button type="button" disabled={readOnly} onClick={finishDrawing}>Finish line</button>}</div>
          <div className="gis-actions"><button type="button" disabled={readOnly || cursor === 0 || drawing >= 0} onClick={() => { setCursor(cursor - 1); setSelected(-1); changed() }}>Undo</button><button type="button" disabled={readOnly || cursor >= history.length - 1 || drawing >= 0} onClick={() => { setCursor(cursor + 1); setSelected(-1); changed() }}>Redo</button><label className="gis-import">Import verified GeoJSON<input type="file" accept=".geojson,.json,application/geo+json,application/json" disabled={readOnly || drawing >= 0} onChange={async (event) => { const file = event.target.files[0]; if (!file) return; if (file.size > 2000000) { setLocalError('GeoJSON must be under 2 MB.'); return } try { const imported = validateImportedGeometry(JSON.parse(await file.text())); commit({ type: 'FeatureCollection', features: [...geometry.features, ...imported.features] }) } catch (error) { setLocalError(error.message) } event.target.value = '' }} /></label></div>
        </section>
      </div>
    </>}

    <section className="gis-map-editor-section" aria-label={tab === 'preview' ? 'Draft animation preview' : 'Editable route map'}>
      <div className="gis-section-heading"><div><h4>{tab === 'preview' ? 'Preview the exact revision before publication' : 'Map alignment & geometry'}</h4><p>{tab === 'preview' ? 'Check the blue route’s origin-to-destination animation and the separate orange road network.' : tool === 'control' ? 'Click the exact known geographic location for the selected control point.' : tool === 'main' || tool === 'benefiting' ? 'Click successive route vertices, then use Finish line.' : 'Click a line or marker to select it. Drag pink handles to correct vertices.'}</p></div>{revision.transform && <label className="gis-check"><input type="checkbox" checked={showOverlay} onChange={(event) => setShowOverlay(event.target.checked)} />Original PNG overlay</label>}</div>
      <Suspense fallback={<p className="gis-empty" role="status">Loading GIS map tools…</p>}><InteractiveRouteMap geometry={displayGeometry} fitKey={`${revision.id}-${tab}`} draft={revision.status !== 'published' || dirty} selectedFeature={selected} editable={!readOnly && tab === 'editor'} onMapClick={mapClick} onSelectFeature={(index) => { setSelected(index); setSelectedVertex(0) }} onMoveVertex={moveVertex} imageOverlay={overlay} /></Suspense>
    </section>

    {tab === 'editor' && <section className="gis-feature-editor" aria-label="Feature and vertex editor"><div className="gis-section-heading"><div><h4>Features &amp; vertices</h4><p>Keep the main route continuous. Benefiting roads stay as individual segments. Imported boundary polygons retain their verified coordinates.</p></div><label>Selected feature<select aria-label="Selected geometry feature" value={selected} disabled={readOnly || drawing >= 0} onChange={(event) => { setSelected(Number(event.target.value)); setSelectedVertex(0) }}><option value={-1}>Choose a feature</option>{geometry.features.map((feature, index) => <option key={index} value={index}>{index + 1}. {feature.properties.layer} · {feature.geometry.type}</option>)}</select></label></div>
      {feature && <><div className="gis-actions"><button type="button" disabled={readOnly || drawing >= 0} onClick={() => { const next = copyGeometry(geometry); next.features.splice(selected, 1); commit(next); setSelected(-1) }}>Delete feature</button>{feature.geometry.type === 'LineString' && <><button type="button" disabled={readOnly || drawing >= 0} onClick={() => attempt(() => commit(reverseLine(geometry, selected)))}>Reverse direction</button><button type="button" disabled={readOnly || drawing >= 0} onClick={() => attempt(() => commit(splitLine(geometry, selected, selectedVertex)))}>Split at selected vertex</button><select aria-label="Line to join" value={joinTarget} disabled={readOnly || drawing >= 0} onChange={(event) => setJoinTarget(event.target.value)}><option value="">Choose line to join</option>{geometry.features.map((item, index) => item.geometry.type === 'LineString' && item.properties.layer === feature.properties.layer && index !== selected && <option key={index} value={index}>Line {index + 1}</option>)}</select><button type="button" disabled={readOnly || joinTarget === '' || drawing >= 0} onClick={() => attempt(() => { commit(joinLines(geometry, selected, Number(joinTarget))); setSelected(-1); setJoinTarget('') })}>Join connected lines</button></>}</div>
        {feature.geometry.type === 'Point' && <label>Marker label<input type="text" maxLength={160} value={feature.properties.label || ''} disabled={readOnly} onChange={(event) => { const next = copyGeometry(geometry); next.features[selected].properties.label = event.target.value; commit(next) }} /></label>}
        {vertices.length > 0 && <div className="gis-vertex-table"><table><thead><tr><th>Vertex</th><th>Longitude</th><th>Latitude</th><th>Actions</th></tr></thead><tbody>{vertices.map((point, index) => <tr key={index} className={index === selectedVertex ? 'gis-row-selected' : undefined}><td><button type="button" aria-pressed={index === selectedVertex} onClick={() => setSelectedVertex(index)}>{index + 1}</button></td>{[0, 1].map((axis) => <td key={axis}><input aria-label={`Vertex ${index + 1} ${axis === 0 ? 'longitude' : 'latitude'}`} type="number" step="0.000001" disabled={readOnly || drawing >= 0} value={point[axis]} onChange={(event) => moveVertex(selected, index, point.map((value, at) => at === axis ? Number(event.target.value) : value))} /></td>)}<td>{feature.geometry.type === 'LineString' && <><button type="button" disabled={readOnly || index === vertices.length - 1 || drawing >= 0} onClick={() => { const next = copyGeometry(geometry); const a = vertices[index]; const b = vertices[index + 1]; next.features[selected].geometry.coordinates.splice(index + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); commit(next) }}>Add after</button><button type="button" disabled={readOnly || vertices.length <= 2 || drawing >= 0} onClick={() => { const next = copyGeometry(geometry); next.features[selected].geometry.coordinates.splice(index, 1); commit(next) }}>Remove</button></>}</td></tr>)}</tbody></table></div>}
      </>}
    </section>}

    <section className="gis-publication" aria-label="GIS review and publication"><h4>Verification &amp; publication</h4><label className="gis-check"><input type="checkbox" disabled={readOnly || drawing >= 0} checked={verified} onChange={(event) => { setVerified(event.target.checked); setDirty(true) }} />I manually checked the map crop, geographic alignment, main route direction, benefiting roads, markers, and any boundary data.</label><p>Review requires four control points with maximum residual ≤ 75 m, one continuous main route, and matching origin / destination markers. An administrator must approve this exact revision before it can be published.</p>
      <div className="gis-actions"><button className="dash-button dash-outline" type="button" disabled={readOnly || drawing >= 0} onClick={() => invoke('save')}>Save draft</button><button className="dash-button dash-primary" type="button" disabled={readOnly || !verified || drawing >= 0 || (!dirty && !['draft', 'rejected'].includes(revision.status))} onClick={() => invoke('submit')}>Submit for review</button></div>
      {permissions.review && revision.status === 'needs_review' && <div className="gis-review-decision"><label>Review notes<textarea value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} maxLength={5000} placeholder="Record alignment checks or required corrections" /></label><div className="gis-actions"><button type="button" disabled={busy || dirty} onClick={() => invoke('approve')}>Approve revision</button><button type="button" disabled={busy || dirty || !reviewNotes.trim()} onClick={() => invoke('reject')}>Reject with comments</button></div>{dirty && <p>Save and submit your edits as a new revision before reviewing it.</p>}</div>}
      {permissions.publish && <div className="gis-actions"><button className="dash-button dash-primary" type="button" disabled={busy || dirty || revision.status !== 'approved'} onClick={() => invoke('publish')}>Publish approved revision</button><button type="button" disabled={busy || dirty || revision.status === 'processing' || revision.status === 'archived'} onClick={() => invoke('archive')}>Archive &amp; withdraw public map</button></div>}
    </section>
  </div>
}
