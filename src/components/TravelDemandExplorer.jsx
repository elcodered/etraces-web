import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/auth'
import { demandSelectionRows, demandSummary, filterDemand, demandCsv, tripNumber, demandColor, overlayColor, measureDemandRows, assumedSurveyCoverage, surveyExpansionFactor } from '../lib/travelDemand.js'
import Icon from './PortalIcon.jsx'
import './TravelDemandExplorer.css'

const TravelDemandMap = lazy(() => import('./TravelDemandMap.jsx'))

export default function TravelDemandExplorer() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [barangay, setBarangay] = useState('Agao')
  const [scope, setScope] = useState('multiple')
  const [chosen, setChosen] = useState(['Agao', 'Datu Silongan', 'Holy Redeemer'])
  const [barangaySearch, setBarangaySearch] = useState('')
  const [showFlows, setShowFlows] = useState(true)
  const [showPuj, setShowPuj] = useState(true)
  const [hiddenRoutes, setHiddenRoutes] = useState([])
  const [importedRoutes, setImportedRoutes] = useState([])
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const [importNotice, setImportNotice] = useState('')
  const [visibleCount, setVisibleCount] = useState(100)
  const [measure, setMeasure] = useState('surveyed')
  const [direction, setDirection] = useState('outgoing')
  const [query, setQuery] = useState('')
  const [minimum, setMinimum] = useState(1)
  const [includeZero, setIncludeZero] = useState(false)
  const [labels, setLabels] = useState(true)
  const [view, setView] = useState('map')
  const [selected, setSelected] = useState(null)
  const [fitKey, setFitKey] = useState(0)
  useEffect(() => {
    let active = true
    api('/admin/travel-demand').then((result) => { if (active) { setData(result); setError('') } }).catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [attempt])
  const activeBarangays = useMemo(() => !data ? [] : scope === 'single' ? [barangay] : scope === 'citywide' ? data.origins : chosen, [data, scope, barangay, chosen])
  const surveyRows = useMemo(() => data ? demandSelectionRows(data, activeBarangays, direction) : [], [data, activeBarangays, direction])
  const rows = useMemo(() => measureDemandRows(surveyRows, measure), [surveyRows, measure])
  const estimated = measure === 'estimated'
  const measureLabel = estimated ? 'Population estimates' : 'Survey counts'
  const tripUnit = estimated ? 'estimated trips' : 'surveyed trips'
  const routeOverlays = useMemo(() => {
    const routes = [...(data?.pujRoutes || []), ...importedRoutes]
    return [...new Map(routes.map((route) => [route.id, route])).values()].map((route, index) => ({ ...route, color: overlayColor(route, index), visible: !hiddenRoutes.includes(route.id) }))
  }, [data, importedRoutes, hiddenRoutes])
  const summary = demandSummary(rows)
  const filtered = useMemo(() => filterDemand(rows, { query, minimum, includeZero }), [rows, query, minimum, includeZero])
  const selectedRow = rows.find((row) => row.id === selected)
  const perspective = scope === 'single' ? barangay : scope === 'citywide' ? 'All Butuan barangays' : `${activeBarangays.length} selected barangays`
  const multiple = scope !== 'single'
  const shownRows = filtered.slice(0, visibleCount)
  const rankMax = Math.max(1, ...rows.map((row) => row.count ?? 0))
  const outgoing = direction === 'outgoing'
  const max = Math.max(1, ...rows.filter((row) => !row.internal).map((row) => row.count ?? 0))
  function selectBarangay(name) { setBarangay(name); setSelected(null); setMinimum(1); setQuery(''); setVisibleCount(100) }
  function toggleBarangay(name) { setChosen((items) => items.includes(name) ? items.filter((item) => item !== name) : [...items, name]); setSelected(null); setVisibleCount(100) }
  function mapBarangay(name) {
    if (scope === 'single') selectBarangay(name)
    else if (scope === 'multiple') toggleBarangay(name)
    else { setScope('single'); selectBarangay(name) }
  }
  function changeScope(value) { setScope(value); setSelected(null); setMinimum(1); setVisibleCount(100) }
  async function importKml(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    if (!/\.kml$/i.test(file.name) || file.size > 4194304) { setImportError('Choose a .kml file up to 4 MB.'); return }
    setImporting(true); setImportError(''); setImportNotice('')
    try {
      const body = new FormData(); body.append('file', file); body.append('kind', 'existing')
      const result = await api('/admin/travel-demand/import', { method: 'POST', body })
      setImportedRoutes((items) => [...new Map([...items, ...result.routes].map((route) => [route.id, route])).values()])
      setHiddenRoutes((items) => items.filter((id) => !result.routes.some((route) => route.id === id)))
      setShowPuj(true); setFitKey((value) => value + 1)
      setImportNotice(`${result.routes.length} route entries loaded from ${file.name}. ${(result.warnings || []).join(' ')}`)
    } catch (err) { setImportError(err.message) } finally { setImporting(false) }
  }
  function exportCsv() {
    const url = URL.createObjectURL(new Blob([demandCsv(filtered, measure)], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url; link.download = `Butuan-${scope === 'single' ? barangay : scope}-${direction}-${measure}.csv`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  if (!data) return <section className="td-loading" role={error ? 'alert' : 'status'}><span className="td-eyebrow">BUTUAN MOBILITY INTELLIGENCE</span><h2>{error ? 'The explorer could not load.' : 'Preparing your city’s travel patterns…'}</h2><p>{error || 'Loading the origin–destination matrix and barangay map.'}</p>{error && <button onClick={() => { setError(''); setAttempt((value) => value + 1) }}>Try again</button>}</section>
  return <section className="td-explorer" aria-label="Butuan Travel Demand Attraction Explorer">
    <header className="td-hero"><div className="td-hero-orbit" aria-hidden="true"><i /><i /><i /><b>↗</b></div><div className="td-hero-copy"><span className="td-eyebrow">BUTUAN CITY / MOBILITY INTELLIGENCE</span><h2>Every trip tells<br />a city’s story<span>.</span></h2><p>Explore where journeys begin, where they lead,<br className="td-desktop-break" /> and the barangays that bring Butuan together.</p><div className="td-hero-tags"><span><i /> Administrator access</span><span>{data.origins.length} barangays</span><span>Origin → Destination</span></div></div><div className="td-hero-caption"><span>TRAVEL DEMAND</span><strong>Attraction Explorer</strong><small>City Transportation and Traffic Management Department</small></div></header>
    <section className={`td-measure-panel${estimated ? ' is-estimated' : ''}`} aria-label="Trip measurement">
      <div><span className="td-eyebrow">SURVEY → POPULATION</span><h3>How trips are counted</h3><div className="td-measure-switch" role="group" aria-label="Trip measurement view">{[['surveyed', 'Survey Counts'], ['estimated', 'Population Estimates']].map(([value, label]) => <button key={value} aria-pressed={measure === value} aria-describedby="td-estimation-basis" className={measure === value ? 'is-active' : ''} onClick={() => { setMeasure(value); setMinimum(1); setVisibleCount(100) }}>{label}</button>)}</div></div>
      <div className="td-measure-explanation" aria-live="polite"><span className="td-assumption-badge">Assumed {assumedSurveyCoverage * 100}% coverage · ×{surveyExpansionFactor}</span><p id="td-estimation-basis">{estimated ? 'Estimated trips = surveyed trips × 20. Assumes the sample represents 5% of the relevant population. Completed respondent counts and the reporting period have not been supplied.' : 'Showing the original survey counts. Switch to Population Estimates to expand them using the agreed 5% coverage assumption.'}</p><small>Estimates represent the same period as the survey. They are not confirmed actual trips or vehicle counts.</small></div>
    </section>
    <div className="td-stats" aria-live="polite">
      {[[multiple ? outgoing ? 'Trips from selection' : 'Trips to selection' : outgoing ? 'Trips originating here' : 'Trips arriving here', tripNumber(summary.total), `${outgoing ? 'From' : 'To'} ${perspective} · ${tripUnit}`, '↗'], [multiple ? 'Within selected barangays' : 'Within the barangay', tripNumber(summary.internal), `${estimated ? 'Estimated' : 'Surveyed'} internal / intra-zonal trips`, '↻'], [outgoing ? 'Connected destinations' : 'Connected origins', summary.connected, 'Other areas with recorded trips', '⌁'], [outgoing ? 'Top destination' : 'Top origin', summary.top?.name || 'No external trips', summary.top ? `${tripNumber(summary.top.count)} ${tripUnit} · ${summary.total ? (summary.top.count / summary.total * 100).toFixed(1) : 0}% of total` : 'Internal trips only', '◎']].map(([label, value, caption, symbol]) => <article key={label}><span className="td-stat-symbol" aria-hidden="true">{symbol}</span><span>{label}</span><strong className={typeof value === 'string' && value.length > 12 ? 'td-stat-name' : ''}>{value}</strong><small>{caption}</small></article>)}
    </div>
    <div className="td-workbench">
      <aside className="td-controls"><div className="td-panel-heading"><span className="td-eyebrow">01 / SET YOUR PERSPECTIVE</span><h3>Follow the flow</h3><p>Compare barangays, then layer PUJ routes over their travel demand.</p></div>
        <div className="td-scope td-segment" aria-label="Barangay coverage">{[['single', 'Single'], ['multiple', 'Multiple'], ['citywide', 'Citywide']].map(([value, text]) => <button key={value} aria-pressed={scope === value} className={scope === value ? 'is-active' : ''} onClick={() => changeScope(value)}>{text}</button>)}</div>
        {scope === 'single' ? <label className="td-field">Selected barangay<select value={barangay} onChange={(event) => selectBarangay(event.target.value)}>{[...data.origins].sort((a, b) => a.localeCompare(b)).map((name) => <option key={name}>{name}</option>)}</select></label> : scope === 'multiple' ? <div className="td-multi-picker"><label className="td-field">Choose barangays<input type="search" aria-label="Search barangays to compare" placeholder="Search barangays…" value={barangaySearch} onChange={(event) => setBarangaySearch(event.target.value)} /></label><div className="td-picker-actions"><span>{chosen.length} selected</span><button onClick={() => setChosen(data.origins)}>Select all</button><button onClick={() => { setChosen([]); setSelected(null) }}>Clear</button></div><div className="td-barangay-checks">{[...data.origins].sort((a, b) => a.localeCompare(b)).filter((name) => name.toLowerCase().includes(barangaySearch.toLowerCase())).map((name) => <label className="td-checkbox" key={name}><input type="checkbox" checked={chosen.includes(name)} onChange={() => toggleBarangay(name)} /><i style={{ background: demandColor(data, name) }} /><span>{name}</span></label>)}</div></div> : <p className="td-scope-note">All {data.origins.length} barangays are included. Use minimum trips to reveal the strongest connections. Click a barangay to focus on it.</p>}
        {scope === 'multiple' && <p className="td-scope-note">Click map markers or boundaries to add or remove barangays.</p>}
        <div className="td-segment" aria-label="Flow direction">{[['outgoing', '↗', 'Outgoing'], ['incoming', '↙', 'Incoming']].map(([value, icon, label]) => <button key={value} aria-pressed={direction === value} className={direction === value ? 'is-active' : ''} onClick={() => { setDirection(value); setSelected(null); setMinimum(1) }}><span aria-hidden="true">{icon}</span>{label}</button>)}</div>
        <p className="td-direction-note">{outgoing ? <>Journeys <strong>from {perspective}</strong> to other areas.</> : <>Journeys from other barangays <strong>to {perspective}</strong>.</>}</p>
        <div className="td-control-divider" />
        <label className="td-field td-search"><span>{multiple ? 'Find a connected area' : outgoing ? 'Find a destination' : 'Find an origin'}</span><div><Icon name="inspection" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search barangay…" /></div></label>
        <label className="td-field">Minimum {tripUnit} <output>{minimum}</output><input type="range" min="1" max={max} value={Math.min(minimum, max)} onChange={(event) => setMinimum(Number(event.target.value))} /><span className="td-range-labels"><span>1 trip</span><span>{tripNumber(max)} trips</span></span></label>
        <div className="td-layer-controls"><span className="td-eyebrow">MAP LAYERS</span><label className="td-checkbox"><input type="checkbox" checked={showFlows} onChange={(event) => setShowFlows(event.target.checked)} /><i className="td-layer-swatch td-layer-demand" /><span>Show demand flows</span></label><label className="td-checkbox"><input type="checkbox" checked={showPuj} onChange={(event) => setShowPuj(event.target.checked)} /><i className="td-layer-swatch td-layer-puj" /><span>Show PUJ / KML routes</span><b>{routeOverlays.filter((route) => route.visible).length}</b></label>
          <div className="td-overlay-list" aria-label="Individual route overlays">{routeOverlays.map((route) => <label className="td-checkbox" key={route.id}><input type="checkbox" checked={route.visible} onChange={() => setHiddenRoutes((items) => items.includes(route.id) ? items.filter((id) => id !== route.id) : [...items, route.id])} /><i style={{ background: route.color }} /><span title={route.source}>{route.name}</span></label>)}</div>
          <label className={`td-kml-import${importing ? ' is-busy' : ''}`}>{importing ? 'Importing route lines…' : '+ Import KML overlay'}<input type="file" aria-label="Import KML overlay" accept=".kml" disabled={importing} onChange={importKml} /></label><small>Your Butuan PUJ file is preloaded. Additional imports clear when you leave this explorer or refresh. Each file supports up to 100 routes / 10,000 vertices. Individual route choices apply when the PUJ layer is enabled.</small>
          {importedRoutes.length > 0 && <button className="td-text-button" onClick={() => { setImportedRoutes([]); setImportNotice('') }}>Remove session imports</button>}
          {importError && <p className="td-import-error" role="alert">{importError}</p>}{importNotice && <p className="td-import-notice" role="status">{importNotice}</p>}
        </div>
        <label className="td-checkbox"><input type="checkbox" checked={labels} onChange={(event) => setLabels(event.target.checked)} /><span>Show map labels &amp; counts</span></label>
        <label className="td-checkbox"><input type="checkbox" checked={includeZero} onChange={(event) => setIncludeZero(event.target.checked)} /><span>Include zero &amp; unrecorded in list</span></label>
        {(query || minimum > 1 || includeZero) && <button className="td-text-button" onClick={() => { setQuery(''); setMinimum(1); setIncludeZero(false) }}>Reset filters</button>}
        <div className="td-legend"><span className="td-eyebrow">READING THE MAP</span><p><i className="td-key-origin" /> Selected barangays &amp; internal trips</p><p><i className="td-key-flow" /> Demand flow · direction of travel</p><p><i className="td-layer-swatch td-layer-puj" /> PUJ / KML road route</p><div className="td-weight-key"><i /><i /><i /><span>More trips, thicker lines</span></div><small>Demand curves connect barangay representative points. PUJ lines follow the supplied KML. Boundary outlines are indicative.</small></div>
      </aside>
      <div className="td-main-panel"><div className="td-map-toolbar"><div><span className="td-eyebrow">02 / EXPLORE CONNECTIONS</span><h3>{outgoing ? 'From' : 'To'} {perspective} <span>· Butuan City</span></h3></div><div className="td-view-tabs" aria-label="Explorer view"><button className={view === 'map' ? 'is-active' : ''} aria-pressed={view === 'map'} onClick={() => setView('map')}>◎ Map</button><button className={view === 'table' ? 'is-active' : ''} aria-pressed={view === 'table'} onClick={() => setView('table')}>☷ Table</button></div></div>
        {view === 'map' ? <div className="td-map-wrap"><Suspense fallback={<div className="td-map-status" role="status">Preparing geographic map…</div>}><TravelDemandMap data={data} barangays={activeBarangays} rows={filtered} measure={measure} showFlows={showFlows} routeOverlays={routeOverlays} showPuj={showPuj} direction={direction} labels={labels} selected={selected} onSelect={setSelected} onBarangay={mapBarangay} fitKey={fitKey} /></Suspense><button className="td-fit-button" onClick={() => setFitKey((value) => value + 1)}>⤢ Fit connections</button><div className="td-map-chip"><i /> {estimated ? 'Estimated' : 'Surveyed'} · {showFlows ? filtered.filter((row) => !row.internal && row.count > 0 && row.location).length : 0} flows · {showPuj ? routeOverlays.filter((route) => route.visible).length : 0} route entries</div></div> : <div className="td-full-table"><table><caption>{measureLabel} · {outgoing ? 'Destinations from' : 'Origins arriving at'} {perspective} · {filtered.length} results</caption><thead><tr><th>Origin → Destination</th><th className={!estimated ? 'td-active-measure' : ''}>Surveyed trips</th><th className={estimated ? 'td-active-measure' : ''}>Estimated trips (×20)</th><th>Share of total</th><th>Connection</th></tr></thead><tbody>{shownRows.map((row) => <tr key={row.id} className={selected === row.id ? 'is-selected' : ''}><td><button onClick={() => setSelected(row.id)}>{row.origin} → {row.destination}</button></td><td className={!estimated ? 'td-active-measure' : ''}>{tripNumber(row.surveyedCount)}</td><td className={estimated ? 'td-active-measure' : ''}>{tripNumber(row.estimatedCount)}</td><td>{row.count == null || !summary.total ? '—' : `${(row.count / summary.total * 100).toFixed(1)}%`}</td><td>{row.internal ? 'Within barangay' : !row.location ? 'Outside map' : 'Between barangays'}</td></tr>)}</tbody></table>{filtered.length > shownRows.length && <button className="td-load-more" onClick={() => setVisibleCount((value) => value + 100)}>Show 100 more connections ({filtered.length} total)</button>}{!filtered.length && <div className="td-empty">No connections match your filters.</div>}</div>}
        {selectedRow && <div className="td-selection" role="status"><span className="td-selection-arrow" aria-hidden="true">{selectedRow.internal ? '↻' : '↗'}</span><div><small>{selectedRow.internal ? 'WITHIN THE BARANGAY' : 'SELECTED CONNECTION'}</small><strong>{selectedRow.origin} <span>→</span> {selectedRow.destination}</strong></div><div className={`td-selection-counts${selectedRow.count == null ? ' is-unrecorded' : ''}`}><div className={!estimated ? 'is-current' : ''}><b>{tripNumber(selectedRow.surveyedCount)}</b><small>Surveyed trips</small></div><span aria-hidden="true">→</span><div className={estimated ? 'is-current' : ''}><b>{tripNumber(selectedRow.estimatedCount)}</b><small>Estimated trips · ×20</small></div></div><button aria-label="Close selected connection" onClick={() => setSelected(null)}>×</button></div>}
        <div className="td-map-footnote"><span>{measureLabel} · {outgoing ? 'Trip production' : 'Trip attraction'} · {activeBarangays.length} barangays</span><span>{summary.missing > 0 ? `${summary.missing} source cells not recorded` : 'All source cells recorded'}</span></div>
      </div>
    </div>
    <section className="td-connections"><div className="td-connections-heading"><div><span className="td-eyebrow">03 / THE NUMBERS BEHIND THE LINES</span><h3>{outgoing ? 'Where journeys go' : 'Where journeys begin'}<span>{filtered.length} connections</span></h3><p>Select a connection to inspect its count. Each row is one directed origin–destination pair. Totals count each pair once.</p></div><button className="td-export" onClick={exportCsv}><Icon name="document" /> Export filtered CSV</button></div><div className="td-rank-list">{shownRows.map((row, index) => <div key={row.id} className={`td-rank-row${selected === row.id ? ' is-selected' : ''}`}><span className="td-rank-number">{String(index + 1).padStart(2, '0')}</span><button className="td-rank-name" onClick={() => setSelected(row.id)}><strong>{multiple ? `${row.origin} → ${row.destination}` : row.name}{row.internal && <em>Internal</em>}{!row.location && <em>Off map</em>}</strong><span className="td-bar"><i style={{ width: `${(row.count ?? 0) / rankMax * 100}%` }} /></span></button><span className="td-rank-count">{tripNumber(row.count)}<small>{row.count == null ? 'source blank' : tripUnit}</small>{estimated && row.count != null && <small>{tripNumber(row.surveyedCount)} surveyed</small>}</span>{data.origins.includes(row.name) ? <button className="td-explore-button" aria-label={`Explore ${row.name}`} onClick={() => { setScope('single'); selectBarangay(row.name) }}>↗</button> : <span className="td-offmap-dash">—</span>}</div>)}</div>{filtered.length > shownRows.length && <button className="td-load-more" onClick={() => setVisibleCount((value) => value + 100)}>Show 100 more connections ({filtered.length} total)</button>}{!filtered.length && <div className="td-empty">No connections match your filters. Try a lower minimum or another barangay name.</div>}</section>
    <footer className="td-source"><div><span className="td-eyebrow">ABOUT THIS DATA</span><p>Spreadsheet snapshot · Imported 9 November 2026 · Reporting period not supplied.</p><p>Survey counts are original recorded trips, not unique vehicles or live traffic. Population estimates use assumed representative 5% coverage (×20); completed respondent counts have not been supplied. Blank cells mean “not recorded”. Outside Butuan has no geographic endpoint or incoming-origin row in this dataset.</p><p>PUJ overlay: Butuan Intra-City PUJ Routes.kml · 12 directional route entries. Road lines are drawn from the supplied KML; demand curves connect barangay representative points. Visual overlap does not establish route capacity or served demand.</p></div><div><a href={data.source.url} target="_blank" rel="noreferrer">Open source spreadsheet ↗</a><a href={data.source.boundaryUrl} target="_blank" rel="noreferrer">Barangay boundary source ↗</a></div></footer>
  </section>
}
