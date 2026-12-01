const storageKey = 'traces-theme'
const changeEvent = 'traces-theme-change'

export function getTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(theme) {
  if (!['light', 'dark'].includes(theme)) return
  document.documentElement.dataset.theme = theme
  try { localStorage.setItem(storageKey, theme) } catch { /* Keep the choice for this page when storage is unavailable. */ }
  window.dispatchEvent(new Event(changeEvent))
}

export function initializeTheme() {
  let saved = 'light'
  try { saved = localStorage.getItem(storageKey) || 'light' } catch { /* Use the default when storage is unavailable. */ }
  document.documentElement.dataset.theme = saved === 'dark' ? 'dark' : 'light'
}

export function subscribeTheme(callback) {
  function onStorage(event) {
    if (event.key === storageKey || event.key === null) {
      initializeTheme()
      callback()
    }
  }
  window.addEventListener(changeEvent, callback)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(changeEvent, callback)
    window.removeEventListener('storage', onStorage)
  }
}
