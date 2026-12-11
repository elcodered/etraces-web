export function duplicateUnitIdentifier(units, applicationType) {
  const fields = applicationType === 'special_permit' ? ['mv', 'plate'] : ['mv', 'body', 'plate']
  for (const field of fields) {
    const identifiers = units.map((unit) => (unit[field] ?? '').trim().toUpperCase())
    if (new Set(identifiers).size !== identifiers.length) return field
  }
  return null
}
