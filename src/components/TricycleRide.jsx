import { useState } from 'react'
import './TricycleRide.css'

// Rectangles on an integer grid keep the illustration crisp at any screen size.
function PixelTricycle() {
  return (
    <svg viewBox="0 0 112 64" shapeRendering="crispEdges" aria-hidden="true">
      <ellipse cx="57" cy="59" rx="46" ry="3" fill="#336b9e" opacity=".13" />
      <g className="tricycle-body">
        {/* Sidecar roof, cabin, and orange passenger compartment. */}
        <path d="M8 18h48v4h4v4H4v-4h4Z" fill="#173c61" />
        <path d="M8 18h44v4H8Z" fill="#f3a24d" />
        <path d="M8 26h4v19H8Zm40 0h4v19h-4Z" fill="#214e77" />
        <path d="M12 26h32v15H12Z" fill="#c4e9fa" />
        <path d="M16 26h8v15h-8Zm20 0h4v15h-4Z" fill="#eaf8ff" />
        <path d="M28 26h4v15h-4Z" fill="#75b4de" />
        <path d="M8 41h44v13H8Zm-4 4h4v9H4Z" fill="#ed7b20" />
        <path d="M12 44h32v4H12Z" fill="#ffb45d" />
        <path d="M8 52h48v4H8Z" fill="#214e77" />
        <path d="M12 47h5v3h-5Z" fill="#ffe4a1" />
        {/* Motorcycle, driver, canopy, and front fork. */}
        <path d="M52 13h32v4H48v-4h4Z" fill="#173c61" />
        <path d="M52 9h28v4H52Z" fill="#ee9236" />
        <path d="M80 17h3v24h-3Z" fill="#214e77" />
        <path d="M59 20h12v4H59Zm-3 4h18v5H56Z" fill="#194d7a" />
        <path d="M60 29h11v9H60Z" fill="#e7b38c" />
        <path d="M69 30h5v5h-5Z" fill="#e7b38c" />
        <path d="M69 29h3v3h-3Z" fill="#173c61" />
        <path d="M57 38h14v9H57Z" fill="#f8fbff" />
        <path d="M68 39h5v4h10v4H70v-4h-2Z" fill="#e7b38c" />
        <path d="M61 47h13v4h5v5h-7v-5H61Z" fill="#294f76" />
        <path d="M51 47h13v4H51Z" fill="#173c61" />
        <path d="M53 51h30v5H53Z" fill="#ed7b20" />
        <path d="M80 41h12v4H80Zm8 4h4v12h-4Z" fill="#214e77" />
        <path d="M84 46h14v4H84Z" fill="#f3a24d" />
        <path d="M93 43h6v5h-6Z" fill="#ffe4a1" />
        <path d="M82 52h18v4H82Z" fill="#ed7b20" />
      </g>
      {[26, 88].map((x) => (
        <g key={x}>
          <path d={`M${x - 6} 49h12v3h3v9h-3v3H${x - 6}v-3h-3v-9h3Z`} fill="#173c61" />
          <path d={`M${x - 4} 53h8v7h-8Z`} fill="#a5c9e4" />
          <g className="tricycle-spokes" style={{ transformOrigin: `${x}px 56px` }}>
            <path d={`M${x - 1} 52h2v9h-2Zm-4 4h10v2h-10Z`} fill="#f1f8ff" />
          </g>
          <rect x={x - 1} y="55" width="2" height="3" fill="#4c7ba4" />
        </g>
      ))}
    </svg>
  )
}

export default function TricycleRide({ compact = false }) {
  const [paused, setPaused] = useState(false)
  return (
    <div className={`tricycle-scene${compact ? ' tricycle-compact' : ''}${paused ? ' tricycle-paused' : ''}`}>
      <div className="tricycle-lane" aria-hidden="true">
        <span className="tricycle-cloud tricycle-cloud-one" />
        <span className="tricycle-cloud tricycle-cloud-two" />
        <span className="tricycle-road" />
        <div className="tricycle-traveler"><PixelTricycle /></div>
      </div>
      <button
        type="button" className="tricycle-pause" aria-pressed={paused}
        aria-label={`${paused ? 'Play' : 'Pause'} ${compact ? 'header' : 'hero'} tricycle animation`}
        onClick={() => setPaused((current) => !current)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          {paused ? <path d="m5 3 8 5-8 5Z" /> : <path d="M4 3h3v10H4Zm5 0h3v10H9Z" />}
        </svg>
      </button>
    </div>
  )
}
