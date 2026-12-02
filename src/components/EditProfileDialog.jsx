import ProfilePhotoEditor from './ProfilePhotoEditor.jsx'
import { useState } from 'react'
import Icon from './PortalIcon.jsx'
import { api, useAuth, useUpdateAuth } from '../lib/auth'
import './ChangePasswordDialog.css'

const profileValues = (user) => ({ name: user.name || '', first_name: user.first_name || '', middle_name: user.middle_name || '', last_name: user.last_name || '', email: user.email || '', username: user.username || '', current_password: '' })

export default function EditProfileDialog({ dialogRef }) {
  const user = useAuth()
  const updateAuth = useUpdateAuth()
  const [values, setValues] = useState(() => profileValues(user))
  const [saving, setSaving] = useState(false)
  const [photoSaving, setPhotoSaving] = useState(false)
  const [photoEditorKey, setPhotoEditorKey] = useState(0)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const structuredName = Boolean(user.first_name || user.last_name)
  const loginChanged = values.email.trim().toLowerCase() !== user.email || (values.username.trim().toLowerCase() || null) !== (user.username || null)
  function clear() { setPhotoEditorKey((value) => value + 1); setValues(profileValues(user)); setError(''); setSuccess('') }
  function change(event) { setValues((current) => ({ ...current, [event.target.name]: event.target.value })); setError(''); setSuccess('') }
  async function save(event) {
    event.preventDefault()
    if (saving || photoSaving) return
    setSaving(true); setError(''); setSuccess('')
    const { name, first_name, middle_name, last_name, ...login } = values
    try {
      const result = await api('/auth/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...login, ...(structuredName ? { first_name, middle_name, last_name } : { name }) }) })
      updateAuth(result.user); setValues(profileValues(result.user)); setSuccess(result.message)
    } catch (failure) { setError(failure.message) } finally { setSaving(false) }
  }
  return <dialog ref={dialogRef} className="admin-password-dialog" aria-labelledby="edit-profile-title" onClose={clear} onCancel={(event) => { if (saving || photoSaving) event.preventDefault() }} onClick={(event) => { if (event.target === dialogRef.current && !(saving || photoSaving)) dialogRef.current.close() }}>
    <div className="admin-password-content">
      <button type="button" className="admin-password-close" aria-label="Close edit profile" disabled={saving || photoSaving} onClick={() => dialogRef.current.close()}><Icon name="close" /></button>
      <span className="dash-eyebrow">YOUR ACCOUNT</span><h2 id="edit-profile-title">Edit profile</h2>
      <p className="admin-password-intro">Update your personal details and sign-in information.</p>
      {error && <p className="admin-password-error" role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}
      <ProfilePhotoEditor key={photoEditorKey} disabled={saving} onBusyChange={setPhotoSaving} />
      <form onSubmit={save}>
        {(structuredName ? [['first_name', 'First name', 'given-name', true], ['middle_name', 'Middle name (optional)', 'additional-name', false], ['last_name', 'Last name', 'family-name', true]] : [['name', 'Full name', 'name', true]]).map(([field, label, complete, required]) => <div className="admin-password-field" key={field}><label htmlFor={`profile-${field}`}>{label}</label><input id={`profile-${field}`} name={field} required={required} maxLength={field === 'name' ? 255 : 80} autoComplete={complete} value={values[field]} disabled={saving || photoSaving} onChange={change} /></div>)}
        <div className="admin-password-field"><label htmlFor="profile-email">Email</label><input id="profile-email" name="email" type="email" required maxLength={255} autoComplete="email" value={values.email} disabled={saving || photoSaving} onChange={change} /></div>
        <div className="admin-password-field"><label htmlFor="profile-username">Username (optional)</label><input id="profile-username" name="username" minLength={3} maxLength={50} pattern="[A-Za-z0-9_.\-]+" autoComplete="username" autoCapitalize="none" spellCheck={false} value={values.username} disabled={saving || photoSaving} onChange={change} /><small>You can always sign in with your email. Usernames use 3–50 letters, numbers, periods, underscores, or hyphens.</small></div>
        {loginChanged && <div className="admin-password-field"><label htmlFor="profile-current-password">Current password</label><input id="profile-current-password" name="current_password" type="password" required autoComplete="current-password" value={values.current_password} disabled={saving || photoSaving} onChange={change} /><small>Confirm your password to change your email or username.</small></div>}
        <div className="admin-password-actions"><button type="button" className="dash-button dash-outline" disabled={saving || photoSaving} onClick={() => dialogRef.current.close()}>Close</button><button type="submit" className="dash-button dash-primary" disabled={saving || photoSaving}>{saving ? 'Saving…' : 'Save profile'}</button></div>
      </form>
    </div>
  </dialog>
}
