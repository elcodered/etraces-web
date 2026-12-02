import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { demandRows, demandSelectionRows, demandSummary, filterDemand, demandCsv, demandColor, overlayColor, assumedSurveyCoverage, surveyExpansionFactor, estimateTrips, measureDemandRows } from './travelDemand.js'

const data = JSON.parse(readFileSync(new URL('../../../etraces-api/database/data/butuan-travel-demand.json', import.meta.url), 'utf8'))

test('Agao flows preserve source direction and include the self trip exactly once', () => {
  const outgoing = demandRows(data, 'Agao')
  const incoming = demandRows(data, 'Agao', 'incoming')
  assert.equal(outgoing.find((row) => row.name === 'Holy Redeemer').count, 8)
  assert.equal(incoming.find((row) => row.name === 'Holy Redeemer').count, 4)
  assert.equal(outgoing.find((row) => row.name === 'Tandang Sora').count, 6)
  assert.equal(outgoing.filter((row) => row.internal).length, 1)
  assert.equal(demandSummary(outgoing).internal, 47)
  assert.equal(demandSummary(outgoing).total, 87)
  assert.equal(demandSummary(outgoing).top.name, 'Diego Silang')
  assert.equal(incoming.length, 86)
  assert.equal(outgoing.length, 87)
})

test('blank and outside cells remain distinct from zero, including in exports', () => {
  const rows = demandRows(data, 'Agao')
  const outside = rows.find((row) => row.name === 'Outside Butuan')
  assert.equal(outside.count, null)
  assert.equal(outside.location, null)
  assert.equal(rows.find((row) => row.name === 'Datu Silongan').count, 0)
  assert.ok(!filterDemand(rows).includes(outside))
  assert.equal(filterDemand(rows, { includeZero: true }).length, 87)
  assert.match(demandCsv([outside]), /"Not recorded"/)
  const incoming = demandRows(data, 'Holy Redeemer', 'incoming').find((row) => row.name === 'Agao')
  assert.match(demandCsv([incoming]), /"Agao","Holy Redeemer","8"/)
})

test('minimum and search filters match lists while summary remains unfiltered', () => {
  const rows = demandRows(data, 'Agao')
  assert.deepEqual(filterDemand(rows, { minimum: 7 }).map((row) => row.name), ['Agao', 'Diego Silang', 'Holy Redeemer'])
  assert.deepEqual(filterDemand(rows, { query: '  tandang ' }).map((row) => row.count), [6])
  assert.equal(demandSummary(rows).total, 87)
  assert.deepEqual(demandRows(data, 'Outside Butuan'), [])
})

test('multiple selection keeps directed pairs unique and combines totals and internal trips', () => {
  const rows = demandSelectionRows(data, ['Agao', 'Datu Silongan', 'Agao'])
  assert.equal(rows.length, 174)
  assert.equal(new Set(rows.map((row) => row.id)).size, 174)
  const summary = demandSummary(rows)
  assert.equal(summary.total, demandSummary(demandRows(data, 'Agao')).total + demandSummary(demandRows(data, 'Datu Silongan')).total)
  assert.equal(summary.internal, 47 + 67)
  assert.equal(rows.find((row) => row.id === 'Agao→Holy Redeemer').count, 8)
  assert.equal(rows.find((row) => row.id === 'Datu Silongan→Holy Redeemer').count, 4)
  assert.match(demandCsv(rows), /"Datu Silongan","Holy Redeemer","4"/)
  assert.deepEqual(demandSelectionRows(data, []), [])
})

test('citywide outgoing totals match the full matrix and incoming does not invent outside origins', () => {
  const rows = demandSelectionRows(data, data.origins)
  assert.equal(rows.length, 86 * 87)
  assert.equal(demandSummary(rows).total, 18307)
  const incoming = demandSelectionRows(data, data.origins, 'incoming')
  assert.equal(incoming.length, 86 * 86)
  assert.equal(new Set(incoming.map((row) => row.id)).size, incoming.length)
  assert.ok(incoming.every((row) => row.origin !== 'Outside Butuan'))
  assert.equal(incoming.find((row) => row.id === 'Agao→Holy Redeemer').count, 8)
})

test('overlay colors group direction variants, and barangay colors remain stable', () => {
  assert.equal(overlayColor({ name: 'PUJ Route 1, East Bound' }, 0), overlayColor({ name: 'PUJ Route 1, West Bound' }, 1))
  assert.notEqual(overlayColor({ name: 'PUJ Route 1' }, 0), overlayColor({ name: 'PUJ Route 2' }, 0))
  assert.equal(demandColor(data, 'Agao'), demandColor(data, 'Agao'))
  assert.notEqual(demandColor(data, 'Agao'), demandColor(data, 'Datu Silongan'))
})

test('the agreed 5% assumption expands Baan Riverside to Diego Silang from 22 to 440', () => {
  assert.equal(assumedSurveyCoverage, 0.05)
  assert.equal(surveyExpansionFactor, 20)
  const original = demandRows(data, 'Baan Riverside')
  const expanded = measureDemandRows(original, 'estimated')
  const connection = expanded.find((row) => row.destination === 'Diego Silang')
  assert.equal(connection.surveyedCount, 22)
  assert.equal(connection.estimatedCount, 440)
  assert.equal(connection.count, 440)
  assert.equal(connection.measure, 'estimated')
  assert.equal(original.find((row) => row.destination === 'Diego Silang').count, 22)
  assert.equal(demandSummary(expanded).total, 118 * 20)
  assert.equal(demandSummary(expanded).internal, 4 * 20)
  assert.equal(estimateTrips(0), 0)
  assert.equal(estimateTrips(null), null)
})

test('switching measure is reversible and never expands already-expanded values twice', () => {
  const original = demandRows(data, 'Agao')
  const estimates = measureDemandRows(original, 'estimated')
  assert.deepEqual(measureDemandRows(estimates, 'estimated'), estimates)
  assert.deepEqual(measureDemandRows(estimates, 'surveyed').map((row) => row.count), original.map((row) => row.count))
  const outside = estimates.find((row) => row.name === 'Outside Butuan')
  assert.equal(outside.surveyedCount, null)
  assert.equal(outside.estimatedCount, null)
  assert.equal(outside.count, null)
  assert.equal(estimates.find((row) => row.name === 'Datu Silongan').count, 0)
})

test('citywide and incoming estimates retain directed pairs and expand their totals once', () => {
  const raw = demandSelectionRows(data, data.origins)
  const estimates = measureDemandRows(raw, 'estimated')
  assert.equal(demandSummary(estimates).total, 366140)
  assert.equal(demandSummary(estimates).internal, demandSummary(raw).internal * 20)
  assert.equal(demandSummary(estimates).missing, demandSummary(raw).missing)
  assert.equal(new Set(estimates.map((row) => row.id)).size, raw.length)
  const incoming = measureDemandRows(demandRows(data, 'Diego Silang', 'incoming'), 'estimated')
  assert.equal(incoming.find((row) => row.origin === 'Baan Riverside').count, 440)
  const minimum = filterDemand(incoming, { query: 'Baan Riverside', minimum: 400 })
  assert.equal(minimum.length, 1)
  assert.equal(filterDemand(measureDemandRows(incoming, 'surveyed'), { query: 'Baan Riverside', minimum: 400 }).length, 0)
})

test('CSV carries raw counts, estimates, selected measure and assumptions without inventing missing data', () => {
  const rows = demandRows(data, 'Baan Riverside').filter((row) => row.name === 'Diego Silang')
  const exported = demandCsv(measureDemandRows(rows, 'estimated'))
  assert.match(exported, /"Baan Riverside","Diego Silang","22","440","440","Population estimates","5","20","Not supplied"/)
  assert.match(demandCsv(rows), /"22","440","22","Survey counts"/)
  const missing = demandRows(data, 'Agao').filter((row) => row.name === 'Outside Butuan')
  assert.match(demandCsv(missing, 'estimated'), /"Not recorded","Not recorded","Not recorded"/)
  assert.match(demandCsv([], 'estimated'), /Estimated trips \(assumed 5% coverage\)/)
})
