import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { suggestRoutes, formatDistance, destinationOptions } from '../lib/routeSuggestions.js'
import { api } from '../lib/auth'
import Icon from './PortalIcon.jsx'
import './PublicScenarioMap.css'

const RoutePlanningMap = lazy(() => import('./RoutePlanningMap.jsx'))

export default function PublicScenarioMap() {
  const [location, setLocation] = useState(null)
  const [destination, setDestination] = useState(null)
  const [pinMode, setPinMode] = useState('')
  const [locating, setLocating] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [focusPoint, setFocusPoint] = useState(null)
  const locationRequest = useRef(0)
  const mapPanel = useRef(null)
  useEffect(() => () => { locationRequest.current += 1 }, [])
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [browseAll, setBrowseAll] = useState(false)
  const [destinationQuery, setDestinationQuery] = useState('')
  const [hiddenIds, setHiddenIds] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [query, setQuery] = useState('')
  const [fit, setFit] = useState({ key: 0, id: '' })

  useEffect(() => {
    let active = true
    api('/public/scenario-map').then(({ map }) => {
      if (active) { setData(map); setLoading(false) }
    }).catch((exception) => { if (active) { setError(exception.message); setLoading(false) } })
    return () => { active = false }
  }, [retry])

  const routes = (data?.routes || []).map((route) => ({ ...route, visible: !hiddenIds.includes(route.id) }))
  const matching = routes.filter((route) => route.name.toLowerCase().includes(query.trim().toLowerCase()))

  const suggestions = useMemo(() => destination ? suggestRoutes((data?.routes || []).filter((route) => !hiddenIds.includes(route.id)), location, destination) : [], [data, hiddenIds, location, destination])
  const places = destinationOptions(routes, destinationQuery)
  const selectedTrip = suggestions.find((item) => item.route.id === selectedId) || suggestions[0]
  const mapRoutes = routes.map((route) => ({ ...route, visible: route.visible && (browseAll || (location && destination && suggestions.some((item) => item.route.id === route.id))) }))
  const tripPath = !browseAll && selectedTrip ? selectedTrip.path : null

  const effectiveSelectedId = browseAll ? selectedId : selectedTrip?.route.id || ''
  const selected = routes.find((route) => route.id === effectiveSelectedId)

  function locateMe() {
    locationRequest.current += 1
    const request = locationRequest.current
    setPinMode(''); setLocationMessage('')
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationMessage('Automatic location needs HTTPS or localhost. Use Pin my location to place yourself on the map.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition((position) => {
      if (request !== locationRequest.current) return
      const coordinates = [position.coords.longitude, position.coords.latitude]
      setSelectedId(''); setBrowseAll(false); setLocation(coordinates); setFocusPoint({ coordinates }); setLocating(false)
      setLocationMessage(`Location found · accuracy approximately ${formatDistance(position.coords.accuracy)}. You can adjust it with Pin my location.`)
    }, (error) => {
      if (request !== locationRequest.current) return
      setLocating(false)
      setLocationMessage(error.code === 1 ? 'Location permission was denied. Use Pin my location instead.' : 'Your location could not be found. Try again or use Pin my location.')
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 })
  }
  function startPin(mode) {
    locationRequest.current += 1; setLocating(false); setPinMode(mode); setLocationMessage('')
    if (window.matchMedia('(max-width: 900px)').matches) mapPanel.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
  }
  function placePin(point) {
    setSelectedId(''); setBrowseAll(false)
    if (pinMode === 'location') {
      setLocation(point); setLocationMessage('Your location was pinned on the map.')
    } else if (pinMode === 'destination') setDestination(point)
    setPinMode('')
  }
  function clearTrip() {
    locationRequest.current += 1; setLocation(null); setDestination(null); setPinMode(''); setLocating(false); setLocationMessage(''); setFocusPoint(null); setSelectedId(''); setBrowseAll(false); setDestinationQuery(''); setHiddenIds([])
  }
  function select(id) {
    setPinMode('')
    setHiddenIds((ids) => ids.filter((value) => value !== id))
    setSelectedId(id)
    setFit((value) => ({ key: value.key + 1, id }))
  }
  function toggle(id, visible) {
    setHiddenIds((ids) => visible ? ids.filter((value) => value !== id) : [...ids, id])
    if (!visible && selectedId === id) setSelectedId('')
  }

  const visibleRoutes = browseAll ? matching : matching.filter((route) => suggestions.some((item) => item.route.id === route.id))
  const coordinateLabel = (point) => `${point[1].toFixed(4)}, ${point[0].toFixed(4)}`
  const pinInstruction = pinMode ? `Click the map to pin ${pinMode === 'location' ? 'your location' : 'your destination'}.` : ''

  return <section className="public-scenario" aria-labelledby="public-scenario-title">
    <div className="public-scenario-heading">
      <div><span className="guest-eyebrow">EXPLORE THE MAP</span><h2 id="public-scenario-title">Your next journey starts here.</h2><p>Find your starting point. Pick a destination. Discover a route that connects them.</p></div>
      {data && <button className="public-browse-button" type="button" onClick={() => { setBrowseAll(true); setSelectedId(''); setHiddenIds([]); setFit((value) => ({ key: value.key + 1, id: '' })) }}><Icon name="arrow" />Show all routes</button>}
    </div>
    {loading ? <div className="public-planner-loading" role="status">Loading your route planner…</div> : error ? <div className="public-planner-loading" role="alert"><p>The route map could not be loaded. {error}</p><button type="button" onClick={() => { setError(''); setLoading(true); setRetry((value) => value + 1) }}>Try again</button></div> : !data ? <p role="status">No saved scenario contains visible reference routes yet.</p> : <>
      <div className="public-scenario-layout">
        <aside className="public-planner-sidebar" aria-label="Trip planner">
          <div className="public-planner-title"><div><span className="public-planner-kicker">LET’S GET YOU THERE</span><h3>Plan your trip</h3></div><span className="public-trip-progress">{location && destination ? 'Ready to explore' : location ? 'Step 2 of 2' : 'Step 1 of 2'}</span></div>
          <div className="public-trip-controls" aria-label="Plan a trip">
            <section className={`public-trip-step${location ? ' is-complete' : ''}${pinMode === 'location' ? ' is-picking' : ''}`} aria-labelledby="trip-start-label">
              <div className="public-step-heading"><span className="public-step-number">{location ? <Icon name="check" /> : '1'}</span><div><span className="public-field-kicker">STARTING POINT</span><h4 id="trip-start-label">{location ? 'Your location is set' : 'Where are you now?'}</h4></div></div>
              {location && <p className="public-pin-value"><span className="public-location-dot" />{coordinateLabel(location)}</p>}
              <button className="public-locate-button" type="button" disabled={locating} onClick={locateMe}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4" /></svg>{locating ? 'Finding you…' : 'Locate me'}</button>
              <button className="public-pin-button" type="button" aria-pressed={pinMode === 'location'} onClick={() => startPin('location')}><span aria-hidden="true">＋</span>Pin my location</button>
              <small>Use your device location or drop a pin on the map.</small>
            </section>
            <section className={`public-trip-step public-trip-step-destination${destination ? ' is-complete' : ''}${pinMode === 'destination' ? ' is-picking' : ''}`} aria-labelledby="trip-destination-label">
              <div className="public-step-heading"><span className="public-step-number">{destination ? <Icon name="check" /> : '2'}</span><div><span className="public-field-kicker">DESTINATION</span><h4 id="trip-destination-label">Where do you want to go?</h4></div></div>
              {destination && <p className="public-pin-value"><span className="public-destination-dot" />{coordinateLabel(destination)}</p>}
              <div className="public-destination-search"><label className="public-scenario-search"><span className="guest-route-sr">Search destinations</span><Icon name="inspection" /><input type="search" disabled={!location} placeholder={location ? 'Search a place or route…' : 'Set your starting point first'} value={destinationQuery} onChange={(event) => setDestinationQuery(event.target.value)} /></label>
                {places.length > 0 && <div className="public-destination-options">{places.map((place) => <button type="button" key={place.label} onClick={() => { setDestination(place.coordinates); setDestinationQuery(''); setSelectedId(''); setBrowseAll(false); setPinMode('') }}><Icon name="arrow" />{place.label}</button>)}</div>}
                {destinationQuery && !places.length && <p>No matching route endpoints. Try pinning your destination.</p>}
              </div>
              <button className="public-pin-button" type="button" aria-pressed={pinMode === 'destination'} onClick={() => startPin('destination')}><Icon name="arrow" />{destination ? 'Change destination' : 'Choose destination'}</button>
              <small>Search mapped route endpoints or choose any point on the map.</small>
            </section>
            {(pinMode || location || destination || locating) && <div className="public-trip-secondary-actions">{pinMode && <button type="button" onClick={() => setPinMode('')}>Cancel pin</button>}{(location || destination || locating) && <button type="button" onClick={clearTrip}><Icon name="close" />Clear trip</button>}</div>}
          </div>
          <p className={`public-trip-notice${pinMode ? ' is-picking' : ''}`} role="status" aria-live="polite">{pinInstruction || locationMessage || (location && destination ? 'Your route options are ready. Choose one below to explore.' : location ? 'Next, search for a destination or pin it on the map.' : 'No exact address needed. You can pin anywhere near your location.')}</p>
          {location && destination && <section className="public-trip-suggestions" aria-label="Suggested routes"><div className="public-suggestions-heading"><h3>Routes for your trip</h3><span>{suggestions.length} options</span></div>
            {suggestions.length ? <div>{suggestions.map(({ route, originDistance, destinationDistance, totalDistance, routeDistance }, index) => <button className={effectiveSelectedId === route.id ? 'is-selected' : ''} aria-pressed={effectiveSelectedId === route.id} type="button" key={route.id} onClick={() => select(route.id)}><span className="public-route-rank">{index === 0 ? 'Shortest matching route' : `Alternative ${index}`}</span><strong>{route.name}</strong><span className="public-trip-distance">{formatDistance(totalDistance)}<small>estimated total</small></span><span>{formatDistance(routeDistance)} along route</span><span className="public-trip-gaps">To route: {formatDistance(originDistance)}<br />From route to destination: {formatDistance(destinationDistance)}</span><span className="public-route-view">{effectiveSelectedId === route.id ? 'Showing on map' : 'View this route'}<Icon name="arrow" /></span></button>)}</div> : <p>No route lines are available to compare. Show the route layers to enable routes.</p>}
            <p className="public-trip-estimate-note">Estimates include the route section and straight-line gaps to your pins. Check local boarding points and travel direction.</p>
          </section>}
          <details className="public-scenario-layers" open={browseAll || undefined}>
            <summary><span>Browse route layers</span><small>{mapRoutes.filter((route) => route.visible).length} visible</small><Icon name="chevron" /></summary>
            <label className="public-scenario-search"><span className="guest-route-sr">Find a map route</span><Icon name="inspection" /><input type="search" placeholder="Search a route name…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            <div className="public-scenario-list">{!browseAll && !destination && <p>Route suggestions appear after you set both pins. Choose Show all routes to browse the full map.</p>}{visibleRoutes.map((route) => <div className={`public-scenario-row${effectiveSelectedId === route.id ? ' is-selected' : ''}`} key={route.id}>
              <input type="checkbox" aria-label={`Show ${route.name}`} checked={route.visible} onChange={(event) => toggle(route.id, event.target.checked)} />
              <button type="button" aria-pressed={effectiveSelectedId === route.id} onClick={() => select(route.id)}><i style={{ background: route.color }} /><span><strong>{route.name}</strong><small>View route ↗</small></span></button>
            </div>)}{!matching.length && <p>No map routes match your search.</p>}</div>
          </details>
        </aside>
        <div className="public-scenario-main" ref={mapPanel}>
          <div className="public-map-heading"><span><span className="public-map-live-dot" />BUTUAN CITY</span><small>{browseAll ? 'Exploring all routes' : location && destination ? 'Your trip at a glance' : 'Start your journey on the map'}</small></div>
          <div className="public-map-stage">
            <Suspense fallback={<p className="public-planner-loading" role="status">Loading interactive map…</p>}><RoutePlanningMap publicView routes={mapRoutes} selectedId={effectiveSelectedId} tripPath={tripPath} fitKey={fit.key} fitRouteId={fit.id} onSelect={select} drawing={Boolean(pinMode)} onMapClick={placePin} userLocation={location} destination={destination} focusPoint={focusPoint} /></Suspense>
            {pinMode && <div className="public-map-pin-prompt"><span className="public-pin-pulse" /><span><strong>{pinMode === 'location' ? 'Place your starting point' : 'Place your destination'}</strong><small>Click anywhere on the map to drop your pin.</small></span><button type="button" aria-label="Cancel placing pin" onClick={() => setPinMode('')}><Icon name="close" /></button></div>}
          </div>
          <div className="public-scenario-details" role="status" aria-live="polite">{selected ? <><Icon name="arrow" /><div><strong>{selected.name}</strong><p>{tripPath ? 'The highlighted section is your suggested route. Purple dashes connect your pins to the closest route points.' : 'Explore this route and its marked line endpoints.'}</p></div></> : <><Icon name="inspection" /><div><strong>{location ? 'Choose your destination to see your route.' : 'A little direction for your next journey.'}</strong><p>Pin anywhere, even away from a road. We’ll find the closest connections to the available routes.</p></div></>}</div>
          <div className="public-map-key"><span><b className="public-key-origin" />Your location</span><span><b className="public-key-destination" />Destination</span><span><b className="public-key-route" />Suggested route</span><span><b className="public-key-connection" />Connection to route</span></div>
        </div>
      </div>
      <p className="public-scenario-source">Map reference: {data.name}. Connections are straight-line estimates, not confirmed walking paths or official boarding stops.</p>
    </>}
  </section>
}
