import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { watchSession } from './sessionLifecycle.js'
import { loginDestination } from './auth.js'

function restoredPage(target) {
  const event = new Event('pageshow')
  Object.defineProperty(event, 'persisted', { value: true })
  target.dispatchEvent(event)
}

function observe(target, readSession) {
  const events = []
  const stop = watchSession({
    onChecking: () => events.push('checking'),
    onUser: (user) => events.push(user),
    onError: (error) => events.push(error),
  }, { target, readSession })
  return { events, stop }
}

test('checks the session on mount and again when Chrome restores a cached page', async () => {
  const target = new EventTarget()
  const user = { status: 'approved', role: 'client' }
  let calls = 0
  const { events, stop } = observe(target, async () => { calls++; return { user } })
  await setImmediate()
  assert.deepEqual(events, ['checking', user])
  target.dispatchEvent(new Event('pageshow'))
  await setImmediate()
  assert.equal(calls, 1)
  restoredPage(target)
  await setImmediate()
  assert.equal(calls, 2)
  assert.deepEqual(events, ['checking', user, 'checking', user])
  stop()
})

test('a cached protected page detects sign-out when restored', async () => {
  const target = new EventTarget()
  const user = { status: 'approved', role: 'admin' }
  const unauthorized = Object.assign(new Error('Unauthenticated.'), { status: 401 })
  let signedIn = true
  const { events, stop } = observe(target, async () => {
    if (!signedIn) throw unauthorized
    return { user }
  })
  await setImmediate()
  target.dispatchEvent(new Event('pagehide'))
  signedIn = false
  restoredPage(target)
  await setImmediate()
  assert.deepEqual(events, ['checking', user, 'checking', unauthorized])
  stop()
})

test('responses from before leaving the page cannot override a restored session', async () => {
  const target = new EventTarget()
  const responses = []
  const { events, stop } = observe(target, () => new Promise((resolve) => responses.push(resolve)))
  target.dispatchEvent(new Event('pagehide'))
  responses[0]({ user: { name: 'Stale user' } })
  await setImmediate()
  assert.deepEqual(events, ['checking'])
  restoredPage(target)
  const currentUser = { name: 'Current user' }
  responses[1]({ user: currentUser })
  await setImmediate()
  assert.deepEqual(events, ['checking', 'checking', currentUser])
  stop()
})

test('cleanup ignores pending results and removes history navigation listeners', async () => {
  const target = new EventTarget()
  let resolve
  let calls = 0
  const { events, stop } = observe(target, () => { calls++; return new Promise((done) => { resolve = done }) })
  stop()
  resolve({ user: { role: 'client' } })
  restoredPage(target)
  await setImmediate()
  assert.equal(calls, 1)
  assert.deepEqual(events, ['checking'])
})

test('only approved sessions redirect, using the effective role and allowed return path', () => {
  for (const [role, path] of Object.entries({ client: '/dashboard', admin: '/admin', evaluator: '/admin', inspector: '/admin', pacd: '/pacd/dashboard' })) {
    assert.equal(loginDestination({ status: 'approved', role }), path)
  }
  assert.equal(loginDestination({ status: 'approved', role: 'custom', access_role: 'evaluator' }), '/admin')
  for (const status of ['pending', 'revision', 'rejected', 'in_review']) {
    assert.equal(loginDestination({ status, role: 'client' }), null)
  }
  assert.equal(loginDestination(null), null)
  assert.equal(loginDestination({ status: 'approved', role: 'client' }, '?next=/inspections/book'), '/inspections/book')
  assert.equal(loginDestination({ status: 'approved', role: 'admin' }, '?next=/inspections/book'), '/admin')
  assert.equal(loginDestination({ status: 'approved', role: 'client' }, '?next=https://example.com'), '/dashboard')
})
