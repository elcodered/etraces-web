import { useState } from 'react'
import Icon from './PortalIcon'
import { api } from '../lib/auth'
import './ChangePasswordDialog.css'

const emptyPasswords = { current_password: '', password: '', password_confirmation: '' }

export default function ChangePasswordDialog({ dialogRef, apiPath = '/admin/password', loginPath = '/login', accountLabel = 'ADMINISTRATOR ACCOUNT' }) {
  const [values, setValues] = useState(emptyPasswords)
  const [visible, setVisible] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function clear() {
    setValues(emptyPasswords); setVisible(false); setError('')
    if (success) window.location.replace(loginPath)
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    if (values.password !== values.password_confirmation) { setError('The new passwords do not match.'); return }
    if (values.password === values.current_password) { setError('Choose a new password different from your current password.'); return }
    setSaving(true); setError('')
    try {
      const result = await api(apiPath, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) })
      setValues(emptyPasswords); setVisible(false); setSuccess(result.message)
    } catch (exception) { setError(exception.message) } finally { setSaving(false) }
  }

  return (
    <dialog ref={dialogRef} className="admin-password-dialog" aria-labelledby="change-password-title" onClose={clear} onCancel={(event) => { if (saving) event.preventDefault() }} onClick={(event) => { if (event.target === dialogRef.current && !saving) dialogRef.current.close() }}>
      <div className="admin-password-content">
        <button type="button" className="admin-password-close" aria-label="Close change password" disabled={saving} onClick={() => dialogRef.current.close()}><Icon name="close" /></button>
        <span className="dash-eyebrow">{accountLabel}</span>
        <h2 id="change-password-title">Change password</h2>
        {success ? <div className="admin-password-success"><span aria-hidden="true">✓</span><p role="status">{success}</p><a className="dash-button dash-primary" href={loginPath}>Back to sign in →</a></div> : <>
          <p className="admin-password-intro">Confirm your current password, then choose a new one for your account.</p>
          {error && <p className="admin-password-error" role="alert">{error}</p>}
          <form onSubmit={submit}>
            {[
              ['current_password', 'Current password', 'current-password'],
              ['password', 'New password', 'new-password'],
              ['password_confirmation', 'Confirm new password', 'new-password'],
            ].map(([name, label, autoComplete]) => <div className="admin-password-field" key={name}><label htmlFor={`change-${name}`}>{label}</label><input id={`change-${name}`} name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete} required minLength={name === 'current_password' ? undefined : 8} value={values[name]} disabled={saving} onChange={(event) => { setValues((current) => ({ ...current, [name]: event.target.value })); setError('') }} aria-describedby={name === 'password' ? 'new-password-hint' : undefined} />{name === 'password' && <small id="new-password-hint">Use at least 8 characters, different from your current password.</small>}</div>)}
            <label className="admin-password-visibility"><input type="checkbox" checked={visible} disabled={saving} onChange={(event) => setVisible(event.target.checked)} /> Show passwords</label>
            <p className="admin-password-note">After updating, you’ll be signed out of your sessions and can sign in with the new password.</p>
            <div className="admin-password-actions"><button type="button" className="dash-button dash-outline" disabled={saving} onClick={() => dialogRef.current.close()}>Cancel</button><button type="submit" className="dash-button dash-primary" disabled={saving}>{saving ? 'Updating…' : 'Update password'}</button></div>
          </form>
        </>}
      </div>
    </dialog>
  )
}
