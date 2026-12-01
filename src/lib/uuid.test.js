import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUuid } from './uuid.js'

test('creates a version 4 UUID on HTTP where randomUUID is unavailable', (context) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  const getRandomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto)
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues } })
  context.after(() => Object.defineProperty(globalThis, 'crypto', descriptor))
  assert.equal(globalThis.crypto.randomUUID, undefined)
  const ids = Array.from({ length: 100 }, createUuid)
  for (const id of ids) {
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  }
  assert.equal(new Set(ids).size, ids.length)
})
