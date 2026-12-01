import AccountAuditTrail from '../components/AccountAuditTrail.jsx'
import { accountStatus } from '../lib/accountApproval.js'
import { useEffect, useState } from 'react'
import AuthHeader from '../components/AuthHeader.jsx'
import { api, loginDestination } from '../lib/auth'
import { watchSession } from '../lib/sessionLifecycle.js'
import './Login.css'
import './PacdDashboard.css'

function validate(values) {
  const errors = {}
  if (!values.email.trim()) errors.email = 'Username or email is required'
  if (!values.password) errors.password = 'Password is required'
  return errors
}

export default function Login({ portal = 'client' }) {
  const isPacd = portal === 'pacd'
  const [values, setValues] = useState({ email: '', password: '' })
  const [touched, setTouched] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [accountReview, setAccountReview] = useState(null)
  const [replacementFiles, setReplacementFiles] = useState({})
  const [reason, setReason] = useState('')
  const [checkingSession, setCheckingSession] = useState(true)
  const errors = validate(values)

  useEffect(() => {
    document.title = isPacd ? 'PACD Personnel Sign-in | TRACES' : 'Sign-in | TRACES Client Access'
  }, [isPacd])

  useEffect(() => watchSession({
    onChecking: () => setCheckingSession(true),
    onUser: (user) => {
      const destination = loginDestination(user, window.location.search)
      if (destination) { window.location.replace(destination); return }
      setCheckingSession(false)
    },
    onError: (error) => {
      if (error.status !== 401) setMessage(error.message)
      setCheckingSession(false)
    },
  }), [])

  function handleChange(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setMessage('')
    setAccountReview(null)
    setReplacementFiles({})
  }

  function handleBlur(event) {
    setTouched((current) => ({ ...current, [event.target.name]: true }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setTouched({ email: true, password: true })
    if (Object.keys(errors).length) {
      document.getElementById(errors.email ? 'email' : 'password').focus()
      return
    }
    if (loading) return
    setLoading(true)
    try {
      const { user } = await api('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: values.email.trim(), password: values.password }) })
      window.location.replace(loginDestination(user, window.location.search))
    } catch (error) { setMessage(error.message); setAccountReview(error.accountReview || null) } finally { setLoading(false) }
  }

  async function replaceDocuments(event) {
    event.preventDefault()
    if (loading) return
    setLoading(true)
    const body = new FormData()
    body.append('login', values.email.trim()); body.append('password', values.password); body.append('reason', reason.trim())
    Object.entries(replacementFiles).forEach(([key, file]) => { if (file) body.append(key, file) })
    try {
      const result = await api('/auth/registration/documents', { method: 'POST', body })
      setAccountReview(result.account_review); setMessage(result.message); setReplacementFiles({}); setReason('')
    } catch (error) { setMessage(error.message) } finally { setLoading(false) }
  }

  return (
    <main className="cgb-login-page">
      <section className="cgb-login-card" aria-label="System sign-in">
        <AuthHeader />

        <div className="cgb-login-body">
          <h2>{isPacd ? 'PACD Personnel Sign-in' : 'Sign-in'}</h2>{isPacd && <p className="cgb-pacd-intro">Sign in to review complaints, follow your workload and record actions taken.</p>}
          {checkingSession ? <p role="status">Checking your session…</p> : <>
          {message && <div role="alert" className="cgb-login-alert">{message}</div>}
          <form onSubmit={handleSubmit} noValidate>
            <div className="cgb-field-group">
              <label htmlFor="email">Username or email</label>
              <input
                id="email" name="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false}
                className="form-control" required value={values.email}
                onChange={handleChange} onBlur={handleBlur}
                aria-invalid={Boolean(touched.email && errors.email)}
                aria-describedby={touched.email && errors.email ? 'email-error' : undefined}
              />
              {touched.email && errors.email && <div id="email-error" className="cgb-field-error">{errors.email}</div>}
            </div>

            <div className="cgb-field-group">
              <label htmlFor="password">Password</label>
              <div className="cgb-password-field">
                <input
                  id="password" name="password" type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password" className="form-control" required
                  value={values.password} onChange={handleChange} onBlur={handleBlur}
                  aria-invalid={Boolean(touched.password && errors.password)}
                  aria-describedby={touched.password && errors.password ? 'password-error' : undefined}
                />
                <button
                  type="button" className="cgb-password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword} aria-controls="password"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    {showPassword
                      ? <path d="M2.3 1 1 2.3l3.1 3.1A12.4 12.4 0 0 0 1 12c1.7 4.1 6 7 11 7 1.7 0 3.3-.3 4.7-.9l5 5 1.3-1.3L2.3 1Zm9.7 16a5 5 0 0 1-5-5c0-.7.1-1.4.4-2l1.5 1.5V12a3 3 0 0 0 3 3h.5l1.5 1.5c-.5.3-1.2.5-1.9.5Zm0-12c5 0 9.3 2.9 11 7a12.7 12.7 0 0 1-3.9 4.9l-2.6-2.6A5 5 0 0 0 9.7 7.5L7.5 5.3C8.9 5.1 10.4 5 12 5Z" />
                      : <path d="M12 5C7 5 2.7 7.9 1 12c1.7 4.1 6 7 11 7s9.3-2.9 11-7c-1.7-4.1-6-7-11-7Zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />}
                  </svg>
                </button>
                {touched.password && errors.password && <div id="password-error" className="cgb-field-error">{errors.password}</div>}
              </div>
            </div>
            <button type="submit" className="cgb-login-button" disabled={loading}>{loading ? 'Signing in…' : 'LOGIN'}</button>
          </form>
          {accountReview && <section className="account-requirements" aria-label="Account requirements"><h3>{accountStatus(accountReview.status)}</h3><p>{({ pending: 'Your documents are awaiting review. No action is required at this time.', in_review: 'An administrator is reviewing your documents.', revision: 'Please address the review notes and submit the requested replacements.', rejected: 'Your account was rejected. Contact CTTMD about the decision.' })[accountReview.status]}</p>{accountReview.review_notes && <p><strong>Latest review notes:</strong> {accountReview.review_notes}</p>}{accountReview.status === 'revision' && <form onSubmit={replaceDocuments}><p>Replace the documents requested below, explain your corrections, and submit them for review.</p>{[['board_resolution', 'Cooperative board resolution'], ['representative_id', 'Representative’s valid ID'], ['cooperative_document', 'Cooperative registration / accreditation']].map(([key, label]) => <label key={key}>{label}<input type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={loading} onChange={(event) => setReplacementFiles((current) => ({ ...current, [key]: event.target.files[0] }))} /></label>)}<label>Corrections made<textarea required maxLength={5000} value={reason} onChange={(event) => setReason(event.target.value)} /></label><button type="submit" className="cgb-login-button" disabled={loading || !reason.trim() || !Object.values(replacementFiles).some(Boolean)}>{loading ? 'Submitting…' : 'Submit replacement documents'}</button></form>}<AccountAuditTrail events={accountReview.account_audit_trail || []} /></section>}
          </>}
          <div className="cgb-guest-access"><span>Just looking around?</span><a href="/guest" className="cgb-guest-button">Continue as guest <span aria-hidden="true">→</span></a><small>Explore services and requirements without an account.</small><a href="/e-sumbong" className="cgb-guest-button">File or track a complaint <span aria-hidden="true">→</span></a></div>
          <div className="cgb-auth-footer">
            {isPacd ? <a href="/login" className="cgb-secondary-button">Client sign-in</a> : <><p>New to TRACES Client Access?</p><a href="/signup" className="cgb-secondary-button">Sign up</a><a href="/pacd/login" className="cgb-pacd-link">PACD personnel sign-in →</a></>}
          </div>
        </div>
      </section>
    </main>
  )
}
