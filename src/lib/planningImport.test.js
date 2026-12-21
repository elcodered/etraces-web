import assert from 'node:assert/strict'
import { test } from 'node:test'
import { importPlanningFiles } from './planningImport.js'

const file = (name) => new File(['sample'], name)
const route = (id, count = 2) => ({ id, lines: [Array.from({ length: count }, () => [125.5, 8.9])] })

test('uploads each file with reference kind, skips duplicates across files, and continues after a failure', async () => {
  const progress = []
  const uploads = []
  const result = await importPlanningFiles([file('a.kml'), file('bad.kml'), file('b.kml')], [route('old')], 'existing', async (form) => {
    assert.equal(form.get('kind'), 'existing')
    const name = form.get('file').name
    uploads.push(name)
    if (name === 'bad.kml') throw new Error('Invalid KML')
    return { routes: name === 'a.kml' ? [route('old'), route('a')] : [route('a'), route('b')], warnings: ['Ignored point'] }
  }, (message) => progress.push(message))
  assert.deepEqual(uploads, ['a.kml', 'bad.kml', 'b.kml'])
  assert.deepEqual(result.added.map((item) => item.id), ['a', 'b'])
  assert.equal(result.duplicates, 2)
  assert.equal(result.importedFiles, 2)
  assert.deepEqual(result.failures, ['bad.kml: Invalid KML'])
  assert.equal(result.warnings[1], 'b.kml: Ignored point')
  assert.equal(progress.length, 3)
})

test('rejects a whole file exceeding vertex capacity and accepts a later smaller file', async () => {
  const result = await importPlanningFiles([file('large.kml'), file('small.kml')], [route('old', 9998)], 'existing', async (form) => ({ routes: [route(form.get('file').name, form.get('file').name === 'large.kml' ? 3 : 2)] }))
  assert.deepEqual(result.added.map((item) => item.id), ['small.kml'])
  assert.equal(result.failures.length, 1)
  assert.match(result.failures[0], /large.kml:.*10,000/)
})

test('enforces route limit across the entire batch', async () => {
  const existing = Array.from({ length: 99 }, (_, index) => route(String(index)))
  const result = await importPlanningFiles([file('a.kml'), file('b.kml')], existing, 'existing', async (form) => ({ routes: [route(form.get('file').name)] }))
  assert.equal(result.added.length, 1)
  assert.equal(result.importedFiles, 1)
  assert.match(result.failures[0], /b.kml:.*100 routes/)
  assert.equal(existing.length, 99)
})

test('honors Retry-After and retries the same file before continuing the batch', async () => {
  const attempts = []
  const waits = []
  const progress = []
  const result = await importPlanningFiles([file('a.kml'), file('b.kml')], [], 'existing', async (form) => {
    const name = form.get('file').name
    attempts.push(name)
    if (attempts.length === 1) throw Object.assign(new Error('Rate limited'), { status: 429, retryAfter: 2 })
    return { routes: [route(name)] }
  }, (message) => progress.push(message), async (ms) => { waits.push(ms) })
  assert.deepEqual(attempts, ['a.kml', 'a.kml', 'b.kml'])
  assert.deepEqual(waits, [1000, 1000])
  assert.equal(result.added.length, 2)
  assert.equal(result.failures.length, 0)
  assert.ok(progress.some((message) => message.includes('in 2s')))
})

test('limits rate-limit retries and reports persistent failures', async () => {
  let attempts = 0
  const result = await importPlanningFiles([file('a.kml')], [], 'existing', async () => {
    attempts++
    throw Object.assign(new Error('Rate limited'), { status: 429, retryAfter: 1 })
  }, () => {}, async () => {})
  assert.equal(attempts, 3)
  assert.deepEqual(result.failures, ['a.kml: Rate limited'])
})
