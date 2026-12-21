// Import one file at a time so the existing upload endpoint can validate each file.
export async function importPlanningFiles(files, existing, kind, upload, onProgress = () => {}, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))) {
  const routes = [...existing]
  const added = []
  const failures = []
  const warnings = []
  const ids = new Set(existing.map((route) => route.id))
  let duplicates = 0
  let importedFiles = 0
  let vertices = existing.reduce((total, route) => total + route.lines.reduce((sum, line) => sum + line.length, 0), 0)
  for (const [index, file] of files.entries()) {
    onProgress(`Importing ${index + 1} of ${files.length}: ${file.name}`)
    try {
      const form = new FormData()
      form.set('file', file)
      form.set('kind', kind)
      let result
      for (let attempt = 0; ; attempt++) {
        try { result = await upload(form); break } catch (error) {
          if (error.status !== 429 || attempt >= 2) throw error
          const delay = Number(error.retryAfter)
          const seconds = Number.isFinite(delay) && delay > 0 ? Math.ceil(delay) : 60
          for (let remaining = seconds; remaining > 0; remaining--) {
            onProgress(`Server upload limit reached. Resuming ${file.name} in ${remaining}s (${index + 1} of ${files.length}). Keep this page open.`)
            await wait(1000)
          }
          onProgress(`Retrying ${index + 1} of ${files.length}: ${file.name}`)
        }
      }
      const seen = new Set(ids)
      const unique = result.routes.filter((route) => {
        if (seen.has(route.id)) return false
        seen.add(route.id)
        return true
      })
      const count = unique.reduce((total, route) => total + route.lines.reduce((sum, line) => sum + line.length, 0), 0)
      if (routes.length + unique.length > 100 || vertices + count > 10000) {
        throw new Error('This file would exceed 100 routes or 10,000 vertices. Import it into a separate scenario.')
      }
      for (const route of unique) { ids.add(route.id); routes.push(route); added.push(route) }
      vertices += count
      duplicates += result.routes.length - unique.length
      importedFiles++
      warnings.push(...(result.warnings || []).map((warning) => `${file.name}: ${warning}`))
    } catch (error) { failures.push(`${file.name}: ${error.message}`) }
  }
  return { added, failures, warnings, duplicates, importedFiles }
}
