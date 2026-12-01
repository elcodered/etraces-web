import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)
export const AuthUpdateContext = createContext(null)
export function useAuth() { return useContext(AuthContext) }
export function useUpdateAuth() { return useContext(AuthUpdateContext) }

export const roleHome = (role) => ({ inspector: '/admin', evaluator: '/admin', admin: '/admin', pacd: '/pacd/dashboard', client: '/dashboard' })[role] || '/login'

export function loginDestination(user, search = '') {
  if (!user || user.status !== 'approved') return null
  const role = user.access_role || user.role
  const next = new URLSearchParams(search).get('next')
  return role === 'client' && next === '/inspections/book' ? next : roleHome(role)
}

export async function api(path, options = {}) {
  const method = options.method || 'GET'
  const headers = { Accept: 'application/json', ...options.headers }
  if (!['GET', 'HEAD'].includes(method)) {
    const csrf = await fetch('/api/auth/csrf', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
    if (!csrf.ok) throw new Error('Cannot connect to Laravel. Make sure the backend is running.')
    headers['X-CSRF-TOKEN'] = (await csrf.json()).token
  }
  let response
  try {
    response = await fetch(`/api${path}`, { ...options, headers, credentials: 'same-origin' })
  } catch {
    throw new Error('Cannot connect to Laravel. Make sure the backend is running.')
  }
  if (response.status >= 500) {
    const error = new Error('The server could not save or load your request. Please try again. If the problem continues, contact CTTMD.')
    error.status = response.status
    throw error
  }
  let result
  try { result = await response.json() } catch { throw new Error('The server did not return a valid response. Check that Laravel is running.') }
  if (!response.ok) {
    const error = new Error(Object.values(result.errors || {}).flat()[0] || result.message || 'The request could not be completed.')
    if (response.status === 429) {
      const retryAfter = Number(response.headers.get('Retry-After'))
      error.retryAfter = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 60
      error.message = `Please wait ${error.retryAfter} seconds before trying again.`
    }
    error.accountReview = result.account_review
    error.status = response.status
    error.errors = result.errors
    throw error
  }
  return result
}

export async function signOut(loginPath = '/login') {
  await api('/auth/logout', { method: 'POST' })
  window.location.replace(loginPath)
}
