export const emptyGeometry = () => ({ type: 'FeatureCollection', features: [] })
export const copyGeometry = (geometry) => structuredClone(geometry)

export function splitLine(geometry, featureIndex, vertexIndex) {
  const result = copyGeometry(geometry)
  const feature = result.features[featureIndex]
  if (feature?.geometry.type !== 'LineString' || vertexIndex <= 0 || vertexIndex >= feature.geometry.coordinates.length - 1) throw new Error('Choose an interior vertex to split the line.')
  const second = copyGeometry(feature)
  second.geometry.coordinates = feature.geometry.coordinates.slice(vertexIndex)
  feature.geometry.coordinates = feature.geometry.coordinates.slice(0, vertexIndex + 1)
  result.features.splice(featureIndex + 1, 0, second)
  return result
}

export function joinLines(geometry, featureIndex, otherIndex) {
  const result = copyGeometry(geometry)
  const a = result.features[featureIndex]
  const b = result.features[otherIndex]
  if (!a || !b || featureIndex === otherIndex || a.geometry.type !== 'LineString' || b.geometry.type !== 'LineString' || a.properties.layer !== b.properties.layer) throw new Error('Choose two separate lines in the same layer.')
  const candidates = []
  for (const reverseA of [false, true]) for (const reverseB of [false, true]) {
    const first = reverseA ? [...a.geometry.coordinates].reverse() : a.geometry.coordinates
    const second = reverseB ? [...b.geometry.coordinates].reverse() : b.geometry.coordinates
    const end = first[first.length - 1]
    const start = second[0]
    const distance = Math.hypot((end[0] - start[0]) * 111320 * Math.cos((end[1] + start[1]) * Math.PI / 360), (end[1] - start[1]) * 111320)
    candidates.push({ first, second, distance })
  }
  candidates.sort((a, b) => a.distance - b.distance)
  const best = candidates[0]
  if (best.distance > 20) throw new Error('These endpoints are more than 20 m apart. Correct their positions before joining.')
  a.geometry.coordinates = [...best.first, ...best.second.slice(best.distance < 0.01 ? 1 : 0)]
  result.features.splice(otherIndex, 1)
  return result
}

export function reverseLine(geometry, featureIndex) {
  const result = copyGeometry(geometry)
  const feature = result.features[featureIndex]
  if (feature?.geometry.type !== 'LineString') throw new Error('Select a line to reverse its direction.')
  feature.geometry.coordinates.reverse()
  if (feature.properties.layer === 'main') {
    for (const marker of result.features) {
      if (['origin', 'destination'].includes(marker.properties.layer)) {
        marker.properties.layer = marker.properties.layer === 'origin' ? 'destination' : 'origin'
        marker.properties.label = marker.properties.layer === 'origin' ? 'Origin' : 'Destination'
      }
    }
  }
  return result
}

export function validateImportedGeometry(value) {
  if (value?.type !== 'FeatureCollection' || !Array.isArray(value.features) || value.features.length > 600) throw new Error('Import a GeoJSON FeatureCollection with at most 600 features.')
  let vertices = 0
  function position(point) {
    if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite) || Math.abs(point[0]) > 180 || Math.abs(point[1]) > 85) throw new Error('Every coordinate must be a numeric WGS84 [longitude, latitude] position.')
    vertices++
    if (vertices > 20000) throw new Error('Simplify the GeoJSON to at most 20,000 vertices.')
  }
  for (const feature of value.features) {
    if (feature?.type !== 'Feature' || !['main', 'benefiting', 'origin', 'destination', 'landmark', 'boundary'].includes(feature.properties?.layer)) throw new Error('Every feature must have a supported properties.layer value.')
    const layer = feature.properties.layer
    const type = feature.geometry?.type
    const coordinates = feature.geometry?.coordinates
    if (['main', 'benefiting'].includes(layer)) {
      if (type !== 'LineString' || !Array.isArray(coordinates) || coordinates.length < 2) throw new Error('Roads must be LineStrings with at least two vertices.')
      coordinates.forEach(position)
    } else if (layer === 'boundary') {
      if (type !== 'Polygon' || !Array.isArray(coordinates) || !coordinates.length) throw new Error('Verified boundaries must be polygons.')
      for (const ring of coordinates) {
        if (!Array.isArray(ring) || ring.length < 4 || JSON.stringify(ring[0]) !== JSON.stringify(ring.at(-1))) throw new Error('Boundary polygon rings must be closed.')
        ring.forEach(position)
      }
    } else {
      if (type !== 'Point') throw new Error('Route markers must use Point geometry.')
      position(coordinates)
    }
  }
  return value
}
