const metresPerDegree = 111320

function projectOnLine(point, line) {
  const xScale = metresPerDegree * Math.cos(point[1] * Math.PI / 180)
  let nearest = { distance: Infinity, along: 0, segment: 0, coordinates: point }
  let travelled = 0
  for (let index = 1; index < line.length; index++) {
    const a = [(line[index - 1][0] - point[0]) * xScale, (line[index - 1][1] - point[1]) * metresPerDegree]
    const b = [(line[index][0] - point[0]) * xScale, (line[index][1] - point[1]) * metresPerDegree]
    const delta = [b[0] - a[0], b[1] - a[1]]
    const lengthSquared = delta[0] ** 2 + delta[1] ** 2
    const fraction = lengthSquared ? Math.max(0, Math.min(1, -(a[0] * delta[0] + a[1] * delta[1]) / lengthSquared)) : 0
    const distance = Math.hypot(a[0] + fraction * delta[0], a[1] + fraction * delta[1])
    if (distance < nearest.distance) nearest = {
      distance, along: travelled + Math.sqrt(lengthSquared) * fraction, segment: index - 1,
      coordinates: [line[index - 1][0] + (line[index][0] - line[index - 1][0]) * fraction, line[index - 1][1] + (line[index][1] - line[index - 1][1]) * fraction],
    }
    travelled += Math.sqrt(lengthSquared)
  }
  return nearest
}

export function distanceToLine(point, line) { return projectOnLine(point, line).distance }

export function suggestRoutes(routes, origin, destination = null) {
  if (!origin) return []
  return routes.flatMap((route) => {
    const parts = route.lines.flatMap((line) => {
      const start = projectOnLine(origin, line)
      const end = destination ? projectOnLine(destination, line) : start
      if (!Number.isFinite(start.distance) || !Number.isFinite(end.distance)) return []
      const forward = start.along <= end.along
      const first = forward ? start : end
      const last = forward ? end : start
      const path = [first.coordinates, ...line.slice(first.segment + 1, last.segment + 1), last.coordinates]
      if (!forward) path.reverse()
      const routeDistance = Math.abs(end.along - start.along)
      const destinationDistance = destination ? end.distance : 0
      return [{ originDistance: start.distance, destinationDistance, routeDistance, totalDistance: start.distance + routeDistance + destinationDistance, path }]
    }).sort((a, b) => a.totalDistance - b.totalDistance)
    return parts.length ? [{ route, ...parts[0] }] : []
  }).sort((a, b) => a.totalDistance - b.totalDistance).slice(0, 3)
}

export function destinationOptions(routes, query) {
  const term = query.trim().toLowerCase()
  if (!term) return []
  return routes.filter((route) => route.name.toLowerCase().includes(term)).flatMap((route) => route.lines.flatMap((line, part) => [
    { label: `${route.name} · start${route.lines.length > 1 ? ` (part ${part + 1})` : ''}`, coordinates: line[0] },
    { label: `${route.name} · end${route.lines.length > 1 ? ` (part ${part + 1})` : ''}`, coordinates: line[line.length - 1] },
  ])).slice(0, 6)
}

export const formatDistance = (metres) => metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`
