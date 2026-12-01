export const tripNumber = (value) => value == null ? 'Not recorded' : value.toLocaleString('en-PH')

export const assumedSurveyCoverage = 0.05
export const surveyExpansionFactor = 1 / assumedSurveyCoverage

export function estimateTrips(surveyedCount) {
  return surveyedCount == null ? null : surveyedCount * surveyExpansionFactor
}

export function measureDemandRows(rows, measure = 'surveyed') {
  return rows.map((row) => {
    const surveyedCount = Object.hasOwn(row, 'surveyedCount') ? row.surveyedCount : row.count
    const estimatedCount = estimateTrips(surveyedCount)
    return { ...row, surveyedCount, estimatedCount, measure, count: measure === 'estimated' ? estimatedCount : surveyedCount }
  })
}

export function demandRows(data, barangay, direction = 'outgoing') {
  const origin = data.origins.indexOf(barangay)
  const destination = data.destinations.indexOf(barangay)
  if (origin < 0 || destination < 0) return []
  const names = direction === 'outgoing' ? data.destinations : data.origins
  return names.map((name, index) => ({
    id: direction === 'outgoing' ? `${barangay}→${name}` : `${name}→${barangay}`,
    focus: barangay,
    name,
    origin: direction === 'outgoing' ? barangay : name,
    destination: direction === 'outgoing' ? name : barangay,
    count: direction === 'outgoing' ? data.matrix[origin][index] : data.matrix[index][destination],
    internal: name === barangay,
    location: data.locations[name] || null,
  })).sort((a, b) => (b.count ?? -1) - (a.count ?? -1) || a.name.localeCompare(b.name))
}

export function demandSummary(rows) {
  const internalRows = rows.filter((row) => row.internal)
  const groups = new Map()
  for (const row of rows.filter((item) => !item.internal && item.count > 0)) {
    groups.set(row.name, (groups.get(row.name) || 0) + row.count)
  }
  const top = [...groups].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
  return {
    total: rows.reduce((sum, row) => sum + (row.count ?? 0), 0),
    internal: internalRows.some((row) => row.count != null) ? internalRows.reduce((sum, row) => sum + (row.count ?? 0), 0) : null,
    connected: groups.size,
    top: top ? { name: top[0], count: top[1] } : undefined,
    missing: rows.filter((row) => row.count == null).length,
  }
}

export function demandSelectionRows(data, barangays, direction = 'outgoing') {
  return [...new Set(barangays)].flatMap((name) => demandRows(data, name, direction))
    .sort((a, b) => (b.count ?? -1) - (a.count ?? -1) || a.id.localeCompare(b.id))
}

const flowColors = ['#d47734', '#15948f', '#cc657c', '#628a38', '#a67b24', '#3a8bb8', '#b7663f']
const routeColors = ['#7661cb', '#4666c6', '#a650b1', '#5754a3', '#b54c99', '#7651a8', '#4860a8']
export function demandColor(data, name) {
  return flowColors[Math.max(0, data.origins.indexOf(name)) % flowColors.length]
}

export function overlayColor(route, index) {
  const number = route.name.match(/Route\s+(\d+)/i)?.[1]
  return routeColors[(number ? Number(number) - 1 : index) % routeColors.length]
}

export function filterDemand(rows, { query = '', minimum = 1, includeZero = false } = {}) {
  return rows.filter((row) => row.name.toLowerCase().includes(query.trim().toLowerCase()) &&
    (row.count == null ? includeZero : row.count === 0 ? includeZero : row.count >= minimum))
}

export function demandCsv(rows, measure = rows[0]?.measure || 'surveyed') {
  const cell = (value) => `"${String(value).replaceAll('"', '""')}"`
  return '\uFEFF' + [[
    'Origin', 'Destination', 'Surveyed trips', 'Estimated trips (assumed 5% coverage)', 'Displayed trips', 'Display mode',
    'Assumed coverage (%)', 'Expansion factor', 'Reporting period', 'Trip type', 'Estimation basis',
  ], ...measureDemandRows(rows, measure).map((row) => [
    row.origin, row.destination, row.surveyedCount ?? 'Not recorded', row.estimatedCount ?? 'Not recorded', row.count ?? 'Not recorded',
    measure === 'estimated' ? 'Population estimates' : 'Survey counts', assumedSurveyCoverage * 100, surveyExpansionFactor,
    'Not supplied', row.internal ? 'Within barangay' : 'Between barangays', 'Assumed representative 5% sample; completed respondent counts not supplied; estimates are not confirmed actual trips or vehicle counts',
  ])].map((row) => row.map(cell).join(',')).join('\r\n')
}
