import { test } from 'node:test'
import assert from 'node:assert/strict'
import { joinLines, reverseLine, splitLine, validateImportedGeometry } from './gisEditing.js'

const line = (coordinates, layer = 'main') => ({ type: 'Feature', properties: { layer }, geometry: { type: 'LineString', coordinates } })
const collection = (...features) => ({ type: 'FeatureCollection', features })

test('split preserves the shared vertex and leaves saved geometry unchanged', () => {
  const original = collection(line([[0, 0], [0.001, 0], [0.001, 0.001]]))
  const split = splitLine(original, 0, 1)
  assert.equal(split.features.length, 2)
  assert.deepEqual(split.features[0].geometry.coordinates.at(-1), split.features[1].geometry.coordinates[0])
  assert.equal(original.features[0].geometry.coordinates.length, 3)
  assert.throws(() => splitLine(original, 0, 0), /interior vertex/)
})

test('join orients connected endpoints and rejects disconnected or different layers', () => {
  const result = joinLines(collection(line([[0, 0], [0.001, 0]]), line([[0.002, 0], [0.001, 0]])), 0, 1)
  assert.deepEqual(result.features[0].geometry.coordinates, [[0, 0], [0.001, 0], [0.002, 0]])
  assert.throws(() => joinLines(collection(line([[0, 0], [0.001, 0]]), line([[10, 0], [11, 0]])), 0, 1), /20 m apart/)
  assert.throws(() => joinLines(collection(line([[0, 0], [0.001, 0]]), line([[0.001, 0], [0.002, 0]], 'benefiting')), 0, 1), /same layer/)
})

test('reverse swaps marker identities and preserves their coordinates', () => {
  const original = collection(line([[0, 0], [0.001, 0]]), { type: 'Feature', properties: { layer: 'origin', label: 'Origin' }, geometry: { type: 'Point', coordinates: [0, 0] } }, { type: 'Feature', properties: { layer: 'destination', label: 'Destination' }, geometry: { type: 'Point', coordinates: [0.001, 0] } })
  const reversed = reverseLine(original, 0)
  assert.deepEqual(reversed.features[0].geometry.coordinates[0], [0.001, 0])
  assert.equal(reversed.features[1].properties.layer, 'destination')
  assert.equal(reversed.features[2].properties.layer, 'origin')
  assert.deepEqual(original.features[0].geometry.coordinates[0], [0, 0])
})

test('GeoJSON imports reject malformed or non-geographic coordinates before reaching the map', () => {
  assert.throws(() => validateImportedGeometry(collection(line([['unknown', 0], [1, 1]]))), /numeric WGS84/)
  assert.throws(() => validateImportedGeometry(collection(line([[200, 0], [1, 1]]))), /numeric WGS84/)
  assert.throws(() => validateImportedGeometry(collection(line([[0, 0]]))), /at least two/)
  const valid = collection(line([[125.5, 8.95], [125.501, 8.951]]))
  assert.equal(validateImportedGeometry(valid), valid)
})
