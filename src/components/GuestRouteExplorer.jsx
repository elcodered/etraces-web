import { useEffect, useState } from 'react'
import Icon from './PortalIcon.jsx'
import PublicScenarioMap from './PublicScenarioMap.jsx'
import { api } from '../lib/auth'
import { RouteMapDialog } from './PublishedRouteMap.jsx'
import './GuestRouteExplorer.css'

const zones = [{ code: 'B', name: 'Blue Zones' }, { code: 'G', name: 'Green Zones' }, { code: 'R', name: 'Red Zones' }, { code: 'Y', name: 'Yellow Zones' }]
const pageSize = 12

export default function GuestRouteExplorer({ onPublicNavigate, isClient = false }) {
  const [catalogs, setCatalogs] = useState([])
  const [catalogId, setCatalogId] = useState('franchise')
  const [zone, setZone] = useState('all')
  const [query, setQuery] = useState('')
  const [routeStatus, setRouteStatus] = useState('all')
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [publishedMaps, setPublishedMaps] = useState([])
  const [mapIndexError, setMapIndexError] = useState('')
  const [selectedRoute, setSelectedRoute] = useState(null)

  useEffect(() => {
    let active = true
    api('/public/route-maps').then(({ maps }) => { if (active) setPublishedMaps(maps) }).catch(() => { if (active) setMapIndexError('Map availability could not be checked. Open a route to try loading its published map.') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    function loadCatalogs(initial = false) {
      api('/public/transport-routes').then((result) => {
        if (active) { setCatalogs(result.catalogs); setError(''); setLoading(false) }
      }).catch((exception) => {
        if (active && initial) { setError(exception.message); setLoading(false) }
      })
    }
    function refreshCatalogs() { loadCatalogs() }
    function refreshVisibleCatalogs() { if (document.visibilityState === 'visible') loadCatalogs() }
    loadCatalogs(true)
    window.addEventListener('focus', refreshCatalogs)
    document.addEventListener('visibilitychange', refreshVisibleCatalogs)
    return () => {
      active = false
      window.removeEventListener('focus', refreshCatalogs)
      document.removeEventListener('visibilitychange', refreshVisibleCatalogs)
    }
  }, [retry])

  const catalog = catalogs.find((item) => item.id === catalogId)
  const routes = catalog?.routes || []
  const activeCount = routes.filter((route) => !route.status || route.status === 'active').length
  const authorizedUnits = routes.reduce((count, route) => count + (route.authorizedUnits || 0), 0)
  const term = query.trim().toLowerCase()
  const matching = routes.filter((route) => (routeStatus === 'all' || (routeStatus === 'active' ? (!route.status || route.status === 'active') : ['inactive', 'dissolved'].includes(route.status))) && (zone === 'all' || route.code.startsWith(zone)) && `${route.code} ${route.name}`.toLowerCase().includes(term))

  function resetFilters() { setRouteStatus('all'); setZone('all'); setQuery(''); setVisibleCount(pageSize) }

  return <div className="guest-route-explorer">
    <section className="guest-hero guest-route-hero" aria-labelledby="route-explorer-title">
      <div><span className="guest-eyebrow">BUTUAN CITY · TRANSPORT ROUTE PLAN</span><h1 id="route-explorer-title">Find your route.<br />Explore your zone.</h1><p>Discover the routes serving Butuan City. Browse by zone, search for a route code or barangay, and explore operational fleets and authorized allocations.</p><div className="guest-route-legend">{zones.map((item) => <span className={`guest-zone-${item.code.toLowerCase()}`} key={item.code}><i />{item.name}</span>)}</div></div>
      <div className="guest-route-stats" aria-label={`${catalog?.label || 'Route catalog'} overview`}><div><strong>{loading ? '—' : routes.length}</strong><span>Listed routes</span></div><div><strong>{loading ? '—' : activeCount}</strong><span>Active routes</span></div><div><strong>{loading ? '—' : authorizedUnits.toLocaleString('en-PH')}</strong><span>Authorized units</span></div><small>Figures reflect the selected route catalog.</small></div>
    </section>

    <PublicScenarioMap />
    {mapIndexError && <p className="guest-catalog-description" role="status">{mapIndexError}</p>}
    <section id="route-catalog" className="guest-route-browser" aria-labelledby="route-browser-title">
      <div className="guest-route-browser-heading"><div><span className="guest-eyebrow">TAKE A CLOSER LOOK</span><h2 id="route-browser-title">Your route reference, in one place.</h2></div><a className="guest-text-link" href={isClient ? '/dashboard#online-services' : '/guest#special-permit'} onClick={isClient ? undefined : (event) => onPublicNavigate?.(event, 'special-permit')}>{isClient ? 'View online services' : 'Understand the services'} <Icon name="arrow" /></a></div>
      <div className="guest-route-filters">
        <div className="guest-catalog-toggle" role="group" aria-label="Choose a route catalog">{[{ id: 'franchise', label: 'Franchise TRP', icon: 'document' }, { id: 'special_permit', label: 'Special Permit', icon: 'permit' }].map((item) => <button type="button" key={item.id} aria-pressed={catalogId === item.id} onClick={() => { setCatalogId(item.id); resetFilters() }}><Icon name={item.icon} /><span>{item.label}</span><small>{catalogs.find((data) => data.id === item.id)?.routes.length ?? '—'}</small></button>)}</div>
        <p className="guest-catalog-description">{catalogId === 'franchise' ? 'Approved TRP routes for franchise applications.' : 'The separate route catalog for Special Permit applications. Dissolved routes remain visible for reference.'}</p>
        <div className="guest-zone-filters" role="group" aria-label="Filter routes by zone"><button type="button" aria-pressed={zone === 'all'} onClick={() => { setZone('all'); setVisibleCount(pageSize) }}>All Zones <span>{routes.length}</span></button>{zones.map((item) => <button type="button" className={`guest-zone-${item.code.toLowerCase()}`} key={item.code} aria-pressed={zone === item.code} onClick={() => { setZone(item.code); setVisibleCount(pageSize) }}><i />{item.name}<span>{routes.filter((route) => route.code.startsWith(item.code)).length}</span></button>)}</div>
        <div className="guest-route-search-row"><label className="guest-route-search" htmlFor="guest-route-search"><Icon name="inspection" /><span className="guest-route-sr">Search by route code or barangay</span><input id="guest-route-search" type="search" placeholder="Search a route code or barangay, e.g. B8 or Ampayon" value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(pageSize) }} /></label><label className="guest-route-status-filter">Route status<select value={routeStatus} onChange={(event) => { setRouteStatus(event.target.value); setVisibleCount(pageSize) }}><option value="all">All routes</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>{(query || zone !== 'all' || routeStatus !== 'all') && <button className="guest-route-clear" type="button" onClick={resetFilters}>Clear filters</button>}</div>
      </div>

      {error ? <div className="guest-route-empty" role="alert"><Icon name="inspection" /><h3>Routes could not be loaded</h3><p>{error}</p><button className="guest-button guest-primary" type="button" onClick={() => { setError(''); setLoading(true); setRetry((value) => value + 1) }}>Try again</button></div> : loading ? <div className="guest-route-empty" role="status"><Icon name="clock" /><h3>Loading the route catalogs…</h3></div> : <>
        <div className="guest-route-results-heading"><p role="status" aria-live="polite"><strong>{matching.length}</strong> {matching.length === 1 ? 'route' : 'routes'}{zone !== 'all' && ` in ${zones.find((item) => item.code === zone).name}`} <span>· {catalog.label}</span></p><small>{catalogId === 'franchise' ? 'Active routes show encoded operational units; inactive routes show authorized units.' : 'Authorized units show the full allocation for each route.'}</small></div>
        {!matching.length ? <div className="guest-route-empty"><Icon name="inspection" /><h3>No routes match your search</h3><p>Try another route code, barangay, or zone.</p><button className="guest-button guest-outline" type="button" onClick={resetFilters}>Show all routes</button></div> : <div className="guest-route-grid">{matching.slice(0, visibleCount).map((route) => {
          const dissolved = route.status === 'dissolved'
          const inactive = dissolved || route.status === 'inactive'
          const showOperationalUnits = catalogId === 'franchise' && !inactive
          const published = publishedMaps.find((map) => map.catalog === catalogId && map.route_code === route.code)
          return <article className={`guest-route-card guest-zone-${route.code[0].toLowerCase()}${inactive ? ' guest-route-dissolved' : ''}`} key={`${catalogId}-${route.code}`}>
            <button type="button" className="guest-route-card-trigger" aria-label={`View route map for ${route.code}: ${route.name}`} aria-haspopup="dialog" onClick={() => { setSelectedRoute({ route, catalog: catalogId, revisionId: published?.revision_id }) }}>
              <span className="guest-route-card-top"><span className="guest-route-code">{route.code}</span><span className={`guest-route-status${inactive ? ' is-dissolved' : ''}`}>{dissolved ? 'Dissolved' : inactive ? 'Inactive route' : 'Active route'}</span></span><h3>{route.name}</h3><span className="guest-route-card-bottom"><span><i />{zones.find((item) => item.code === route.code[0])?.name}</span><span className="guest-route-allocation"><strong>{showOperationalUnits ? (route.existingUnitCount ?? 0) : (route.authorizedUnits ?? 'N/A')}</strong><small>{showOperationalUnits ? 'operational units' : 'authorized units'}</small></span></span>{dissolved && <span className="guest-route-reference">Reference only · unavailable for new permit applications.</span>}
              <span className={`guest-route-map-action${published ? '' : ' is-unavailable'}`}>{published ? 'Explore interactive map' : 'Map awaiting publication'}<Icon name="arrow" /></span>
            </button>
          </article>
        })}</div>}
        {matching.length > visibleCount && <div className="guest-route-load-more"><span>Showing {Math.min(visibleCount, matching.length)} of {matching.length} routes</span><button type="button" className="guest-button guest-outline" onClick={() => setVisibleCount((count) => count + pageSize)}>Explore more routes <Icon name="chevron" /></button></div>}
      </>}
    </section>
    <section className="guest-route-next"><div><span className="guest-eyebrow">FOUND YOUR ROUTE?</span><h2>Turn your next step into an application.</h2><p>{isClient ? 'Prepare your unit records and requirements, then continue with your cooperative’s application.' : 'Read the service guide, prepare your requirements, and create a cooperative account when you’re ready.'}</p></div><a className="guest-button guest-primary" href={isClient ? (catalogId === 'special_permit' ? '/applications/special-permit' : '/applications/new-franchise') : '/guest#getting-started'} onClick={isClient ? undefined : (event) => onPublicNavigate?.(event, 'getting-started')}>{isClient ? (catalogId === 'special_permit' ? 'Apply for a special permit' : 'Apply for a franchise') : 'How to get started'} <Icon name="arrow" /></a></section>
    {selectedRoute && <RouteMapDialog {...selectedRoute} onClose={() => { setSelectedRoute(null) }} />}
  </div>
}
