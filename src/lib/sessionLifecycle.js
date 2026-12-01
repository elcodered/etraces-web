import { api } from './auth.js'

// Chrome can restore a page from its back/forward cache without remounting React.
export function watchSession({ onChecking, onUser, onError }, {
  target = window,
  readSession = () => api('/auth/me', { cache: 'no-store' }),
} = {}) {
  let active = true
  let request = 0
  async function check() {
    const current = ++request
    onChecking()
    try {
      const { user } = await readSession()
      if (active && current === request) onUser(user)
    } catch (error) {
      if (active && current === request) onError(error)
    }
  }
  function onPageShow(event) { if (event.persisted) void check() }
  function onPageHide() { request++ }
  target.addEventListener('pageshow', onPageShow)
  target.addEventListener('pagehide', onPageHide)
  void check()
  return () => {
    active = false
    request++
    target.removeEventListener('pageshow', onPageShow)
    target.removeEventListener('pagehide', onPageHide)
  }
}
