import { test } from 'node:test'
import assert from 'node:assert/strict'
import { api } from './auth.js'

test('server errors never expose SQL, paths, or submitted account details', async (t) => {
  const json = t.mock.fn(async () => ({ message: 'SQLSTATE[42S22]: Unknown column account_audit_trail; update users set email = private@example.com', exception: 'QueryException' }))
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 500, json }))
  await assert.rejects(api('/client/account'), (error) => {
    assert.equal(error.status, 500)
    assert.match(error.message, /Please try again/)
    assert.doesNotMatch(error.message, /SQLSTATE|account_audit_trail|private@example.com|QueryException/)
    return true
  })
  assert.equal(json.mock.callCount(), 0)
})

test('non-JSON server failures also return a useful message', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 503, json: async () => { throw new SyntaxError('HTML response') } }))
  await assert.rejects(api('/auth/me'), (error) => error.status === 503 && error.message.includes('Please try again'))
})

test('validation messages remain available for correcting submitted fields', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 422, json: async () => ({ message: 'Validation failed.', errors: { profile_photo: ['The picture must be 2 MB or smaller.'] } }) }))
  await assert.rejects(api('/client/account'), (error) => {
    assert.equal(error.status, 422)
    assert.equal(error.message, 'The picture must be 2 MB or smaller.')
    assert.deepEqual(error.errors, { profile_photo: ['The picture must be 2 MB or smaller.'] })
    return true
  })
})
