import { useEffect, useMemo, useRef, useState } from 'react'
import './ImageRouteMap.css'

function length(line) {
  return line.slice(1).reduce((total, point, index) => total + Math.hypot(point[0] - line[index][0], point[1] - line[index][1]), 0)
}

export default function ImageRouteMap({ visualization, compact = false, draft = false }) {
  const crop = visualization.crop
  const original = useMemo(() => ({ x: crop.x, y: crop.y, width: crop.width, height: crop.height }), [crop.x, crop.y, crop.width, crop.height])
  const [view, setView] = useState(original)
  const [replay, setReplay] = useState(0)
  const [showMain, setShowMain] = useState(true)
  const [showBenefiting, setShowBenefiting] = useState(true)
  const [imageError, setImageError] = useState(false)
  const drag = useRef(null)
  const svg = useRef(null)
  const frame = useRef(null)
  const lines = useMemo(() => (visualization.main || []).map((line) => visualization.reverse_direction ? [...line].reverse() : line), [visualization.main, visualization.reverse_direction])
  const longest = lines.reduce((best, line) => length(line) > length(best) ? line : best, [])
  const first = longest[0]
  const last = longest[longest.length - 1]
  const zoom = (factor) => setView((value) => {
    const scale = Math.max(0.04, Math.min(1.5, value.width / original.width * factor))
    const width = original.width * scale
    const height = original.height * scale
    return { x: value.x + (value.width - width) / 2, y: value.y + (value.height - height) / 2, width, height }
  })
  useEffect(() => {
    const element = svg.current
    const wheel = (event) => {
      event.preventDefault()
      const matrix = element.getScreenCTM()
      if (!matrix) return
      const point = element.createSVGPoint()
      point.x = event.clientX; point.y = event.clientY
      const anchor = point.matrixTransform(matrix.inverse())
      const factor = event.deltaY > 0 ? 1.15 : 1 / 1.15
      setView((value) => {
        const scale = Math.max(0.04, Math.min(1.5, value.width / original.width * factor))
        const width = original.width * scale
        const height = original.height * scale
        return { x: anchor.x - (anchor.x - value.x) * width / value.width, y: anchor.y - (anchor.y - value.y) * height / value.height, width, height }
      })
    }
    const cancelDrag = () => { drag.current = null }
    element.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('blur', cancelDrag)
    return () => {
      element.removeEventListener('wheel', wheel)
      window.removeEventListener('blur', cancelDrag)
    }
  }, [original])
  function pointerDown(event) {
    if (event.button !== 0 || event.isPrimary === false || drag.current) return
    const matrix = svg.current.getScreenCTM()
    if (!matrix) return
    const inverse = matrix.inverse()
    const point = svg.current.createSVGPoint()
    point.x = event.clientX; point.y = event.clientY
    const anchor = point.matrixTransform(inverse)
    drag.current = { pointerId: event.pointerId, anchor, view: { ...view }, inverse }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function pointerMove(event) {
    const gesture = drag.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    const point = svg.current.createSVGPoint()
    point.x = event.clientX; point.y = event.clientY
    const anchor = point.matrixTransform(gesture.inverse)
    setView({ ...gesture.view, x: gesture.view.x + gesture.anchor.x - anchor.x, y: gesture.view.y + gesture.anchor.y - anchor.y })
  }
  function pointerEnd(event) {
    if (drag.current?.pointerId !== event.pointerId) return
    drag.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  return <div ref={frame} className={`image-route-map${compact ? ' image-route-compact' : ''}`}>
    <div className="image-route-badge">{draft ? 'Draft preview' : 'Published map'} · Image view</div>
    <svg ref={svg} viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} className="image-route-canvas" aria-label="Interactive image map with automatically traced routes" role="img" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd}>
      <image href={visualization.image_url} x={crop.x} y={crop.y} width={crop.width} height={crop.height} onError={() => setImageError(true)} />
      {showBenefiting && (visualization.benefiting || []).map((line, index) => <polyline key={`benefiting-${index}`} points={line.map((point) => point.join(',')).join(' ')} className="image-route-benefiting" vectorEffect="non-scaling-stroke" />)}
      {showMain && lines.map((line, index) => <g key={`${index}-${replay}`}><polyline points={line.map((point) => point.join(',')).join(' ')} className="image-route-halo" vectorEffect="non-scaling-stroke" /><polyline points={line.map((point) => point.join(',')).join(' ')} className="image-route-main" pathLength="1" vectorEffect="non-scaling-stroke" /></g>)}
      {showMain && first && last && [[first, 'A', '#138971'], [last, 'B', '#c7485e']].map(([point, label, color]) => <g key={label} transform={`translate(${point[0]} ${point[1]}) scale(${view.width / (compact ? 390 : 850)})`}><circle r="12" fill={color} stroke="white" strokeWidth="2" /><text y="4" textAnchor="middle" fill="white" fontSize="11" fontFamily="Arial" fontWeight="700">{label}</text></g>)}
    </svg>
    {imageError && <p className="image-route-error" role="alert">The map image could not load. Reopen this route to try again.</p>}
    <div className="image-route-tools"><button type="button" aria-label="Zoom in on image map" onClick={() => zoom(1 / 1.4)}>+</button><button type="button" aria-label="Zoom out on image map" onClick={() => zoom(1.4)}>−</button><button type="button" onClick={() => setView(original)}>Fit map</button>{!compact && <><button type="button" onClick={() => setReplay((value) => value + 1)}>Replay route</button><button type="button" onClick={() => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else frame.current.requestFullscreen?.().catch(() => {}) }}>Fullscreen</button><label><input type="checkbox" checked={showMain} onChange={(event) => setShowMain(event.target.checked)} />Main route</label><label><input type="checkbox" checked={showBenefiting} onChange={(event) => setShowBenefiting(event.target.checked)} />Red / orange lines</label></>}</div>
    {!compact && <p className="image-route-note">Drag to pan. Use + / − or scroll to zoom. A and B mark the ends of the longest traced segment. This follows the PNG image; GPS alignment is not established.</p>}
  </div>
}
