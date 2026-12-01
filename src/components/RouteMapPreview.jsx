import Icon from './PortalIcon.jsx'
import './RouteMapPreview.css'

export default function RouteMapPreview() {
  return <aside className="dash-route-preview" aria-labelledby="route-preview-title">
    <div className="dash-route-preview-heading"><div><span className="dash-eyebrow">EXPLORE BUTUAN</span><h2 id="route-preview-title">TRP &amp; Route Pathfinder</h2></div><span className="dash-map-preview-badge">Map preview</span></div>
    <div className="dash-route-map">
      <svg className="dash-route-map-svg" viewBox="0 0 440 225" role="img" aria-label="Sample map layout showing an illustrative route between points A and B">
        <defs><pattern id="route-preview-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" className="dash-map-grid" /></pattern></defs>
        <rect width="440" height="225" fill="url(#route-preview-grid)" />
        <g className="dash-map-blocks"><rect x="18" y="22" width="65" height="42" rx="8" /><rect x="120" y="20" width="64" height="44" rx="8" /><rect x="214" y="20" width="83" height="44" rx="8" /><rect x="327" y="22" width="92" height="42" rx="8" /><rect x="20" y="98" width="63" height="45" rx="8" /><rect x="121" y="98" width="64" height="45" rx="8" /><rect x="215" y="98" width="82" height="45" rx="8" /><rect x="327" y="98" width="91" height="45" rx="8" /><rect x="20" y="177" width="64" height="29" rx="7" /><rect x="121" y="177" width="125" height="29" rx="7" /><rect x="280" y="177" width="138" height="29" rx="7" /></g>
        <path className="dash-map-streets" d="M0 80H440M0 160H440M101 0V225M200 0V160M312 0V160M263 160V225" />
        <path className="dash-map-street-center" d="M0 80H440M0 160H440M101 0V225M200 0V160M312 0V160M263 160V225" />
        <path className="dash-map-route-shadow" d="M54 160H176Q200 160 200 136V104Q200 80 224 80H362" />
        <path className="dash-map-route" d="M54 160H176Q200 160 200 136V104Q200 80 224 80H362" />
        <circle cx="54" cy="160" r="20" className="dash-map-point-halo" /><circle cx="54" cy="160" r="12" className="dash-map-point" /><text x="54" y="164" textAnchor="middle" className="dash-map-point-label">A</text>
        <circle cx="362" cy="80" r="20" className="dash-map-point-halo" /><circle cx="362" cy="80" r="12" className="dash-map-point" /><text x="362" y="84" textAnchor="middle" className="dash-map-point-label">B</text>
        <path d="m270 75 7 5-7 5" className="dash-map-direction" />
      </svg>
      <span className="dash-map-sample-label">Illustrative layout</span>
    </div>
    <div className="dash-route-preview-footer"><div><strong>Your route, at a glance.</strong><p>Browse routes, zones, and authorized units.</p></div><a href="/dashboard/trp" aria-label="Browse the Transport Route Plan route catalog"><Icon name="arrow" /></a></div>
  </aside>
}
