import { useEffect, useState } from 'react'
import { AuthContext, AuthUpdateContext, roleHome } from '../lib/auth'
import { watchSession } from '../lib/sessionLifecycle.js'

export default function SessionGate({ role, children }) {
  const [state, setState] = useState({ loading: true, user: null, error: '' })
  useEffect(() => watchSession({
    onChecking: () => setState({ loading: true, user: null, error: '' }),
    onUser: (user) => {
      if (!user || user.status !== 'approved') { window.location.replace(role === 'pacd' ? '/pacd/login' : '/login'); return }
      if (!(role === 'admin' ? ['admin', 'inspector', 'evaluator'] : [role]).includes(user.access_role || user.role)) { window.location.replace(roleHome(user.access_role || user.role)); return }
      setState({ loading: false, user, error: '' })
    },
    onError: (error) => {
      if (error.status === 401) { window.location.replace(role === 'pacd' ? '/pacd/login' : '/login'); return }
      setState({ loading: false, user: null, error: error.message })
    },
  }), [role])
  if (state.loading || state.error) return <main style={{ maxWidth: 520, margin: '15vh auto', padding: 32, background: 'var(--theme-surface, white)', borderRadius: 12 }}><h1 style={{ fontSize: 24 }}>TRACES</h1><p role="status">{state.error || 'Checking your session…'}</p>{state.error && <><button onClick={() => window.location.reload()}>Try again</button> <a href={role === 'pacd' ? '/pacd/login' : '/login'}>Return to sign-in</a></>}</main>
  return <AuthUpdateContext.Provider value={(user) => setState((current) => ({ ...current, user }))}><AuthContext.Provider value={state.user}>{children}</AuthContext.Provider></AuthUpdateContext.Provider>
}
