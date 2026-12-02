import assert from 'node:assert/strict'
import test from 'node:test'
import { routeFleetCapacity } from './routeFleetCapacity.js'

test('encoding stops at the approved limit including a zero limit', () => {
  assert.equal(routeFleetCapacity(9, 10).remaining, 1)
  assert.equal(routeFleetCapacity(9, 10).canAdd, true)
  assert.equal(routeFleetCapacity(10, 10).canAdd, false)
  assert.equal(routeFleetCapacity(10, 10).reached, true)
  assert.equal(routeFleetCapacity(0, 0).canAdd, false)
})

test('lowered limits retain the encoded count while blocking additions', () => {
  const capacity = routeFleetCapacity(17, 10)
  assert.equal(capacity.remaining, 0)
  assert.equal(capacity.over, true)
  assert.equal(capacity.canAdd, false)
  assert.equal(routeFleetCapacity(17, 18).canAdd, true)
})

test('unknown or invalid limits do not grant encoding access', () => {
  for (const limit of [undefined, null, NaN, -1, 1.5, '10']) {
    assert.equal(routeFleetCapacity(0, limit).known, false)
    assert.equal(routeFleetCapacity(0, limit).canAdd, false)
  }
})
