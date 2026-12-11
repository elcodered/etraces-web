export function groupUnitDocuments(units, documents) {
  const groupedIds = new Set()
  const groups = units.map((unit, index) => {
    const entries = ['orcr', 'insurance'].flatMap((key) => documents
      .filter((document) => document.key === `${key}-${unit.id}`)
      .map((document) => {
        groupedIds.add(document.id)
        return { ...document, label: key === 'orcr' ? 'OR/CR' : 'Vehicle insurance' }
      }))
    return { unit, number: index + 1, documents: entries }
  })
  return { general: documents.filter((document) => !groupedIds.has(document.id)), groups }
}
