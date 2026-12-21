import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/auth'
import { importPlanningFiles } from '../lib/planningImport.js'
import { createUuid } from '../lib/uuid.js'
import './RoutePlanningWorkspace.css'

const RoutePlanningMap = lazy(() => import('./RoutePlanningMap.jsx'))
const jsonOptions = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const kilometres = (value) => `${((value || 0) / 1000).toFixed(2)} km`

export default function RoutePlanningWorkspace() {
  const [scenarios, setScenarios] = useState([])
  const [canEdit, setCanEdit] = useState(false)
  const [scenario, setScenario] = useState(null)
  const [name, setName] = useState('New route comparison')
  const [notes, setNotes] = useState('')
  const [tolerance, setTolerance] = useState(15)
  const [history, setHistory] = useState({ entries: [[]], index: 0 })
  const routes = history.entries[history.index]
  const [selectedId, setSelectedId] = useState('')
  const [selectedPart, setSelectedPart] = useState(0)
  const selected = routes.find((route) => route.id === selectedId)
  const [drawingId, setDrawingId] = useState('')
  const [fitKey, setFitKey] = useState(0)
  const [fitRouteId, setFitRouteId] = useState('')
  const [fitSource, setFitSource] = useState('')
  const fileGroups = useMemo(() => {
    const groups = new Map()
    for (const route of routes) {
      if (!/\.(kml|geojson|json)$/i.test(route.source || '')) continue
      if (!groups.has(route.source)) groups.set(route.source, [])
      groups.get(route.source).push(route)
    }
    return [...groups.entries()]
  }, [routes])
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [importFailures, setImportFailures] = useState([])
  const [comparison, setComparison] = useState(null)
  const [comparisonError, setComparisonError] = useState('')
  const [loadRetry, setLoadRetry] = useState(0)
  const [importKind, setImportKind] = useState('existing')
  const requestKey = useMemo(() => JSON.stringify({ routes, tolerance_m: tolerance }), [routes, tolerance])
  const current = !drawingId && comparison?.key === requestKey ? comparison.result : null
  const corridors = current?.corridors
  const vertices = selected?.lines[selectedPart] || []

  useEffect(() => {
    let active = true
    api('/admin/planning/scenarios').then((result) => { if (active) { setScenarios(result.scenarios); setCanEdit(result.can_edit) } }).catch((error) => { if (active) setError(error.message) })
    return () => { active = false }
  }, [loadRetry])
  useEffect(() => {
    if (drawingId || busy) return
    let active = true
    const controller = new AbortController()
    const timer = setTimeout(() => {
      api('/admin/planning/compare', { ...jsonOptions(JSON.parse(requestKey)), signal: controller.signal }).then((result) => { if (active) { setComparison({ key: requestKey, result }); setComparisonError('') } }).catch((error) => { if (active) setComparisonError(error.message) })
    }, 600)
    return () => { active = false; clearTimeout(timer); controller.abort() }
  }, [requestKey, drawingId, busy])
  useEffect(() => {
    if (!dirty) return
    const warn = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function commit(next) {
    setHistory((previous) => {
      const value = typeof next === 'function' ? next(previous.entries[previous.index]) : next
      const entries = [...previous.entries.slice(0, previous.index + 1), value].slice(-40)
      return { entries, index: entries.length - 1 }
    })
    setDirty(true)
    setComparisonError('')
  }
  function updateRoute(id, changes) { commit((items) => items.map((route) => route.id === id ? { ...route, ...changes } : route)) }
  function fit(id = '', source = '') { setFitSource(source); setFitRouteId(id); setFitKey((value) => value + 1) }
  function select(id, part = 0) { setSelectedId(id); setSelectedPart(part) }
  function applyScenario(value) {
    setScenario(value)
    setName(value?.name || 'New route comparison')
    setNotes(value?.notes || '')
    setTolerance(value?.tolerance_m || 15)
    setHistory({ entries: [value?.routes || []], index: 0 })
    setSelectedId(''); setSelectedPart(0); setDrawingId(''); setDirty(false); setComparison(null); setComparisonError(''); fit()
  }
  async function loadScenario(id) {
    if (dirty && !window.confirm('Discard unsaved changes and open another scenario?')) return
    if (!id) { applyScenario(null); setMessage('Started a new planning scenario.'); return }
    setBusy(true); setError(''); setMessage('')
    try { applyScenario((await api(`/admin/planning/scenarios/${id}`)).scenario) } catch (error) { setError(error.message) } finally { setBusy(false) }
  }
  async function save() {
    setBusy(true); setError(''); setMessage('')
    try {
      const payload = { name, notes, tolerance_m: tolerance, routes, ...(scenario ? { expected_version: scenario.version } : {}) }
      const result = await api(scenario ? `/admin/planning/scenarios/${scenario.id}` : '/admin/planning/scenarios', { ...jsonOptions(payload), method: scenario ? 'PUT' : 'POST' })
      setScenario(result.scenario); setDirty(false)
      setScenarios((items) => [result.scenario, ...items.filter((item) => item.id !== result.scenario.id)])
      setMessage(`Scenario saved as version ${result.scenario.version}. Visible existing routes are available on the public Transport Route Plan map.`)
    } catch (error) { setError(error.message) } finally { setBusy(false) }
  }
  async function importFile(event) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    setImportFailures([])
    const input = event.currentTarget.elements.namedItem('file')
    const files = Array.from(input.files)
    try {
      const result = await importPlanningFiles(files, routes, importKind,
        (form) => api('/admin/planning/import', { method: 'POST', body: form }), setMessage)
      if (result.added.length) { commit((items) => [...items, ...result.added]); fit() }
      setMessage(`Imported ${result.added.length} routes from ${result.importedFiles} of ${files.length} files. ${result.duplicates} duplicate routes skipped. Save the scenario to keep these references. ${result.warnings.join(' ')}`)
      setImportFailures(result.failures)
      if (!result.failures.length) input.value = ''
    } catch (error) { setError(error.message) } finally { setBusy(false) }
  }

  async function addPublished() {
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await api('/admin/planning/published-routes')
      const ids = new Set(routes.map((route) => route.id))
      const added = result.routes.filter((route) => !ids.has(route.id))
      if (routes.length + added.length > 100) throw new Error('Use a separate scenario to keep the comparison within 100 routes.')
      if (added.length) { commit((items) => [...items, ...added]); fit() }
      setMessage(`${added.length} published geographic routes added. ${result.skipped_image_maps ? `${result.skipped_image_maps} image-only maps were skipped because they do not have geographic coordinates.` : ''}`)
    } catch (error) { setError(error.message) } finally { setBusy(false) }
  }
  async function exportFile() {
    setBusy(true); setError('')
    try {
      const result = await api('/admin/planning/export', jsonOptions({ name, routes }))
      const url = URL.createObjectURL(new Blob([result.kml], { type: 'application/vnd.google-earth.kml+xml' }))
      const link = document.createElement('a')
      link.href = url; link.download = result.filename; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('KML exported with separate existing/proposed labels. Proposed lines remain planning alternatives.')
    } catch (error) { setError(error.message) } finally { setBusy(false) }
  }
  function startDrawing() {
    const id = createUuid()
    const route = { id, name: `Proposed route ${routes.filter((route) => route.kind === 'proposed').length + 1}`, kind: 'proposed', color: '#8757d6', visible: true, source: 'Drawn planning alternative', lines: [[]] }
    commit((items) => [...items, route]); select(id); setDrawingId(id)
  }
  function mapClick(point) {
    if (!drawingId) return
    commit((items) => items.map((route) => route.id === drawingId ? { ...route, lines: [[...route.lines[0], point]] } : route))
  }
  function finishDrawing() {
    const route = routes.find((route) => route.id === drawingId)
    if (!route || new Set(route.lines[0].map((point) => JSON.stringify(point))).size < 2) { commit((items) => items.filter((route) => route.id !== drawingId)); setSelectedId('') }
    setDrawingId('')
  }
  function moveVertex(id, part, index, point) {
    commit((items) => items.map((route) => route.id === id ? { ...route, lines: route.lines.map((line, lineIndex) => lineIndex === part ? line.map((position, at) => at === index ? point : position) : line) } : route))
  }
  function duplicate() {
    const copy = { ...structuredClone(selected), id: createUuid(), name: `${selected.name.slice(0, 135)} (alternative)`, kind: 'proposed', color: '#8757d6', visible: true, source: `Alternative to ${selected.name}`.slice(0, 250) }
    commit((items) => [...items, copy]); select(copy.id)
  }

  return <section className="planning-workspace" aria-label="Route planning and overlap comparison">
    <div className="planning-intro"><span className="dash-eyebrow">FUTURE ROUTE PLANNING</span><h2>Compare existing routes and possible additions.</h2><p>Import KML or GeoJSON, draw alternatives, and inspect where route lines share a corridor. The public Transport Route Plan map automatically displays visible existing routes from the most recently saved scenario that contains them. Save changes to update the public map. Notes and proposed alternatives stay private.</p></div>
    {error && <p className="planning-feedback planning-error" role="alert">{error} <button type="button" onClick={() => setLoadRetry((value) => value + 1)}>Reload library</button></p>}
    {importFailures.length > 0 && <details className="planning-feedback planning-error"><summary>{importFailures.length} files could not be imported. View details</summary><ul>{importFailures.map((failure, index) => <li key={index}>{failure}</li>)}</ul><p>Successful imports are still in this scenario. Save them before leaving. You can select only the failed files to try again.</p></details>}
    {message && <p className="planning-feedback" role="status">{message}</p>}
    <div className="planning-scenario-bar"><label>Saved scenarios<select value={scenario?.id || ''} disabled={busy || Boolean(drawingId)} onChange={(event) => loadScenario(event.target.value)}><option value="">New scenario</option>{scenarios.map((item) => <option key={item.id} value={item.id}>{item.name} · v{item.version}</option>)}</select></label><button type="button" disabled={busy || Boolean(drawingId)} onClick={() => loadScenario('')}>New scenario</button><button type="button" className="dash-button dash-primary" disabled={!canEdit || busy || Boolean(drawingId) || !name.trim()} onClick={save}>Save scenario{dirty ? ' *' : ''}</button><button type="button" disabled={busy || Boolean(drawingId) || !routes.length} onClick={exportFile}>Export KML</button></div>
    <div className="planning-details"><label>Scenario name<input value={name} maxLength={160} disabled={!canEdit || busy} onChange={(event) => { setName(event.target.value); setDirty(true) }} /></label><label>Planning notes<textarea value={notes} maxLength={5000} disabled={!canEdit || busy} onChange={(event) => { setNotes(event.target.value); setDirty(true) }} placeholder="Purpose, assumptions, HH-OD dataset reference, or corridors to review" /></label></div>
    <div className="planning-stats"><div><strong>{routes.length}</strong><span>Routes in scenario</span></div><div><strong>{routes.filter((route) => route.kind === 'existing').length}</strong><span>Existing / reference routes</span></div><div><strong>{routes.filter((route) => route.kind === 'proposed').length}</strong><span>Proposed routes</span></div><div><strong>{current ? current.summary.max_routes_on_shared_section : '—'}</strong><span>Most routes on a shared section</span></div><div><strong>{current ? kilometres(current.summary.shared_length_m) : '—'}</strong><span>Estimated shared corridor length</span></div></div>
    <div className="planning-note">Route totals describe this scenario, not how many routes the city should authorize. Choosing new services still needs HH-OD demand, road restrictions, and operational capacity. Nearby parallel lines may represent separate roads; verify shared-road results against the road network.</div>
    <div className="planning-layout"><aside className="planning-layers" aria-label="Route layers">
      <form onSubmit={importFile} className="planning-import"><h3>Add route lines</h3><label>Import as<select value={importKind} disabled={!canEdit || busy || Boolean(drawingId)} onChange={(event) => setImportKind(event.target.value)}><option value="existing">Existing / reference routes</option><option value="proposed">Proposed alternatives</option><option value="auto">Keep exported route labels</option></select></label><label>KML or GeoJSON files<input name="file" aria-label="Route line files" type="file" multiple accept=".kml,.geojson,.json" required disabled={!canEdit || busy || Boolean(drawingId)} /></label><button type="submit" disabled={!canEdit || busy || Boolean(drawingId)}>{busy ? 'Working…' : 'Import selected files'}</button><button type="button" disabled={!canEdit || busy || Boolean(drawingId)} onClick={addPublished}>Add published geographic routes</button><p>Select multiple files with Ctrl/Cmd or Shift. Click a filename below to locate its visible routes. Up to 100 routes / 10,000 vertices per scenario. Image-only PNG maps cannot be spatially compared until georeferenced.</p></form>
      {fileGroups.length > 0 && <div className="planning-file-library"><h3>Imported files</h3>{fileGroups.map(([source, items]) => <button type="button" key={source} disabled={busy || Boolean(drawingId) || !items.some((route) => route.visible)} onClick={() => { const first = items.find((route) => route.visible); select(first.id); fit('', source) }}><strong>{source}</strong><small>{items.length} route{items.length === 1 ? '' : 's'} · {items.filter((route) => route.visible).length} visible</small></button>)}<p>Use the route checkboxes below to show hidden lines.</p></div>}
      <h3>Route layers <small>{routes.filter((route) => route.visible).length} visible</small></h3>{!routes.length && <p className="planning-empty">Import a KML file to locate the map and begin comparing routes.</p>}
      <div className="planning-route-list">{routes.map((route) => <div className={`planning-route-row${selectedId === route.id ? ' is-selected' : ''}`} key={route.id}><input type="checkbox" aria-label={`Show ${route.name}`} checked={route.visible} disabled={!canEdit || busy || Boolean(drawingId)} onChange={(event) => updateRoute(route.id, { visible: event.target.checked })} /><button type="button" disabled={Boolean(drawingId)} aria-pressed={selectedId === route.id} onClick={() => { select(route.id); fit(route.id) }}><i style={{ background: route.color }} /><span><strong>{route.name}</strong>{route.source && <small>{route.source}</small>}<small>{route.kind === 'existing' ? 'Existing / reference' : 'Proposed'} · {route.lines.length} part{route.lines.length === 1 ? '' : 's'}{current?.route_lengths_m[route.id] ? ` · ${kilometres(current.route_lengths_m[route.id])}` : ''}</small></span></button><button type="button" aria-label={`Locate ${route.name}`} disabled={Boolean(drawingId)} onClick={() => { select(route.id); fit(route.id) }}>↗</button></div>)}</div>
    </aside><div className="planning-main"><div className="planning-map-actions"><button type="button" disabled={busy || !canEdit || Boolean(drawingId) || routes.length >= 100} onClick={startDrawing}>Draw proposed route</button>{drawingId && <button type="button" onClick={finishDrawing}>Finish route</button>}<button type="button" disabled={!routes.length} onClick={() => fit()}>Fit all routes</button><button type="button" disabled={!canEdit || Boolean(drawingId) || history.index === 0 || busy} onClick={() => { setHistory((value) => ({ ...value, index: value.index - 1 })); setDirty(true) }}>Undo</button><button type="button" disabled={!canEdit || Boolean(drawingId) || history.index >= history.entries.length - 1 || busy} onClick={() => { setHistory((value) => ({ ...value, index: value.index + 1 })); setDirty(true) }}>Redo</button><label>Match tolerance<select aria-label="Shared corridor tolerance" value={tolerance} disabled={busy || Boolean(drawingId) || !canEdit} onChange={(event) => { setTolerance(Number(event.target.value)); setDirty(true) }}>{[1, 3, 5, 10, 15, 20, 30].map((value) => <option key={value} value={value}>{value} m</option>)}</select></label></div>
      {drawingId && <p className="planning-feedback" role="status">Click successive positions on the map, then Finish route. Drawn lines are sketches; they are not automatically snapped to roads.</p>}
      <Suspense fallback={<p className="planning-empty" role="status">Loading route planning map…</p>}><RoutePlanningMap routes={routes} corridors={corridors} selectedId={selectedId} selectedPart={selectedPart} editable={canEdit && !busy} drawing={Boolean(drawingId)} fitKey={fitKey} fitRouteId={fitRouteId} fitSource={fitSource} onMapClick={mapClick} onSelect={select} onMoveVertex={moveVertex} /></Suspense>
      <p className="planning-comparison-status" role="status">{drawingId ? 'Finish drawing to update the comparison.' : comparisonError || (current ? `${current.summary.compared_routes} visible routes compared at ${tolerance} m tolerance. Click a highlighted section to see its route count.` : 'Updating shared-corridor comparison…')}</p>
    </div></div>
    {selected && <section className="planning-route-editor" aria-label="Selected planning route"><h3>{selected.name}</h3><div className="planning-route-fields"><label>Route name<input value={selected.name} maxLength={160} disabled={!canEdit || busy || Boolean(drawingId)} onChange={(event) => updateRoute(selected.id, { name: event.target.value })} /></label><label>Type<select value={selected.kind} disabled={!canEdit || busy || Boolean(drawingId)} onChange={(event) => updateRoute(selected.id, { kind: event.target.value })}><option value="existing">Existing / reference</option><option value="proposed">Proposed alternative</option></select></label><label>Color<input type="color" value={selected.color} disabled={!canEdit || busy} onChange={(event) => updateRoute(selected.id, { color: event.target.value })} /></label><label>Line part<select value={selectedPart} disabled={Boolean(drawingId)} onChange={(event) => setSelectedPart(Number(event.target.value))}>{selected.lines.map((_, index) => <option key={index} value={index}>Part {index + 1}</option>)}</select></label></div><p>Source: {selected.source || 'Planning workspace'}. {selected.kind === 'existing' ? 'Duplicate this reference as an alternative to edit its line.' : 'Drag the pink map handles or edit exact coordinates below.'}</p><div className="planning-map-actions"><button type="button" disabled={!canEdit || busy || Boolean(drawingId) || routes.length >= 100} onClick={duplicate}>Duplicate as proposed alternative</button><button type="button" disabled={!canEdit || busy || Boolean(drawingId)} onClick={() => { commit((items) => items.filter((route) => route.id !== selected.id)); setSelectedId('') }}>Remove from scenario</button></div>
      {selected.kind === 'proposed' && <div className="planning-vertex-scroll"><table><thead><tr><th>Vertex</th><th>Longitude</th><th>Latitude</th><th>Action</th></tr></thead><tbody>{vertices.map((point, index) => <tr key={index}><td>{index + 1}</td>{[0, 1].map((axis) => <td key={axis}><input type="number" step="0.000001" aria-label={`Planning vertex ${index + 1} ${axis === 0 ? 'longitude' : 'latitude'}`} value={point[axis]} disabled={!canEdit || busy || Boolean(drawingId)} onChange={(event) => { const number = Number(event.target.value); if (Number.isFinite(number) && Math.abs(number) <= (axis === 0 ? 180 : 85)) moveVertex(selected.id, selectedPart, index, point.map((value, at) => at === axis ? number : value)) }} /></td>)}<td><button type="button" disabled={!canEdit || busy || Boolean(drawingId) || vertices.length <= 2} onClick={() => updateRoute(selected.id, { lines: selected.lines.map((line, part) => part === selectedPart ? line.filter((_, at) => at !== index) : line) })}>Remove vertex</button></td></tr>)}</tbody></table></div>}
    </section>}
    <section className="planning-overlaps" aria-label="Shared route section summary"><h3>Route pairs sharing estimated corridors</h3><p>Each route is counted once, including multipart or reverse-direction lines. A crossing point alone is not a shared corridor. This is a geometric comparison, not a demand forecast.</p>{!current ? <p role="status">{comparisonError || 'Waiting for the current comparison…'}</p> : !current.pairs.length ? <p>No shared corridors were found among the visible routes at this tolerance.</p> : <div className="planning-table-scroll"><table><thead><tr><th>Existing / proposed pair</th><th>Shared length</th><th>Share of each route</th></tr></thead><tbody>{current.pairs.map((pair) => <tr key={pair.route_ids.join('|')}><td>{pair.route_names.join(' ↔ ')}</td><td>{kilometres(pair.length_m)}</td><td>{pair.overlap_percent[0]}% / {pair.overlap_percent[1]}%</td></tr>)}</tbody></table></div>}</section>
    {scenario?.history?.length > 0 && <details className="planning-history"><summary>Scenario save history</summary><ol>{scenario.history.map((event) => <li key={event.version}>Version {event.version} · {event.action} · {new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(event.created_at.endsWith('Z') ? event.created_at : `${event.created_at.replace(' ', 'T')}Z`))}</li>)}</ol></details>}
  </section>
}
