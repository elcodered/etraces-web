import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToLine, suggestRoutes } from './routeSuggestions.js'
const line = [[125.5, 8.95], [125.52, 8.95]]
const route = { id: 'a', lines: [line] }

test('finds the nearest point inside a segment, not just its endpoints', () => {
  assert.ok(distanceToLine([125.51, 8.951], line) > 110)
  assert.ok(distanceToLine([125.51, 8.951], line) < 112)
  assert.ok(distanceToLine([125.51, 8.95], line) < 0.001)
})
test('clamps to segment endpoints and handles repeated points', () => {
  assert.ok(distanceToLine([125.53, 8.95], line) > 1000)
  assert.equal(distanceToLine(line[0], [line[0], line[0]]), 0)
})
test('suggests the nearest available route even for pins far from route lines', () => {
  assert.equal(suggestRoutes([route], [125.51, 8.951]).length, 1)
  assert.equal(suggestRoutes([route], [125.51, 9.5]).length, 1)
  const trip = suggestRoutes([route], [125.501, 8.96], [125.519, 8.97])[0]
  assert.ok(trip.originDistance > 800)
  assert.ok(trip.destinationDistance > 800)
  assert.ok(trip.path.every((point) => point[1] === 8.95))
  assert.deepEqual(suggestRoutes([route], null), [])
})
test('uses one continuous route part without inventing links between disconnected parts', () => {
  const multipart = { id: 'b', lines: [line, [[125.6, 8.95], [125.62, 8.95]]] }
  assert.equal(suggestRoutes([multipart], [125.51, 8.95], [125.515, 8.95]).length, 1)
  const trip = suggestRoutes([multipart], [125.51, 8.95], [125.61, 8.95])[0]
  assert.ok(trip.originDistance > 800 || trip.destinationDistance > 800)
  assert.ok(trip.path.every(([lng]) => lng <= 125.52) || trip.path.every(([lng]) => lng >= 125.6))
})
test('ranks by proximity and returns at most three choices', () => {
  const routes = [0.004, 0.003, 0.002, 0.001].map((offset, id) => ({ id, lines: [line.map(([lng, lat]) => [lng, lat + offset])] }))
  assert.deepEqual(suggestRoutes(routes, [125.51, 8.95]).map((item) => item.route.id), [3, 2, 1])
})

test('ranks by trip length along the route, rather than only distance to the pins', () => {
  const direct = { id: 'direct', lines: [[[125.5, 8.951], [125.52, 8.951]]] }
  const detour = { id: 'detour', lines: [[[125.5, 8.95], [125.5, 8.98], [125.52, 8.98], [125.52, 8.95]]] }
  const results = suggestRoutes([detour, direct], [125.5, 8.95], [125.52, 8.95])
  assert.equal(results[0].route.id, 'direct')
  assert.ok(results[0].totalDistance < results[1].totalDistance)
})
test('clips the suggested section to the two projected trip points in either order', () => {
  const origin = [125.505, 8.95]
  const destination = [125.515, 8.95]
  const forward = suggestRoutes([route], origin, destination)[0]
  const reverse = suggestRoutes([route], destination, origin)[0]
  assert.deepEqual(forward.path, [origin, destination])
  assert.deepEqual(reverse.path, [destination, origin])
  assert.ok(Math.abs(forward.totalDistance - reverse.totalDistance) < 0.01)
  assert.ok(forward.routeDistance > 1000 && forward.routeDistance < 1200)
})
