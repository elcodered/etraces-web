import ProfilePhotoInput from './ProfilePhotoInput.jsx'
import AccountAvatar from './AccountAvatar.jsx'
import { useEffect, useRef, useState } from 'react'
import { api, useAuth, useUpdateAuth } from '../lib/auth'
import { accountFields, accountDocuments } from '../lib/cooperativeAccount.js'
import AccountAuditTrail from './AccountAuditTrail.jsx'
import { AccountChangeSummary } from './CooperativeAccountChange.jsx'
import Icon from './PortalIcon.jsx'
import './CooperativeAccount.css'

export default function CooperativeAccountProfile() {
  const user = useAuth()
  const updateAuth = useUpdateAuth()
  const [editing, setEditing] = useState(false)
  const [values, setValues] = useState({})
  const [files, setFiles] = useState({})
  const [removePhoto, setRemovePhoto] = useState(false)
  const [reason, setReason] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const errorNotice = useRef(null)
  useEffect(() => { if (error) errorNotice.current?.scrollIntoView({ block: 'nearest' }) }, [error])
  const pending = user.account_change?.status === 'pending'
  const liaisonChanged = (values.name || '').trim() !== user.name
  useEffect(() => {
    let active = true
    api('/client/account').then(({ user: latest }) => { if (active) updateAuth(latest) }).catch((failure) => { if (active) setError(failure.message) })
    return () => { active = false }
    // Refresh once when the account panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  function edit() {
    setValues(Object.fromEntries(accountFields.map(([field]) => [field, user[field] || ''])))
    setFiles({}); setRemovePhoto(false); setReason(''); setPassword(''); setError(''); setMessage(''); setEditing(true)
  }
  async function submit(event) {
    event.preventDefault()
    if (saving) return
    if (liaisonChanged && (!files.board_resolution || !files.representative_id)) {
      setError('Attach an updated board resolution and the new representative’s valid ID for a liaison change.'); return
    }
    setSaving(true); setError(''); setMessage('')
    const body = new FormData()
    accountFields.forEach(([field]) => body.append(field, values[field].trim()))
    body.append('remove_profile_photo', removePhoto ? '1' : '0')
    body.append('reason', reason.trim()); body.append('current_password', password)
    Object.entries(files).forEach(([field, file]) => { if (file) body.append(field, file) })
    try {
      const result = await api('/client/account/change-request', { method: 'POST', body })
      updateAuth(result.user); setMessage(result.message); setPassword(''); setFiles({}); setEditing(false)
    } catch (failure) { setError(failure.message) } finally { setSaving(false) }
  }
  return <div className="cooperative-account-profile">
    <div className="cooperative-account-photo"><AccountAvatar user={user} large decorative={false} /><span className="dash-approved"><Icon name="check" /> Administrator approved</span></div>
    <dl className="dash-profile">{accountFields.map(([field, label]) => <div key={field}><dt>{label}</dt><dd>{user[field] || 'Not provided'}</dd></div>)}</dl>
    <p className="dash-panel-note">Updates to your profile picture, liaison, account details, or verification documents require administrator approval. Your current details remain active during review.</p>
    {message && <p role="status" className="account-change-success">{message}</p>}
    {error && <p ref={errorNotice} role="alert" className="account-change-error">{error}</p>}
    {!editing && !pending && <button type="button" className="dash-button dash-primary" onClick={edit}>Edit cooperative account</button>}
    {editing && !pending && <form className="account-change-form" onSubmit={submit}>
      <h3>Request account changes</h3>
      <fieldset disabled={saving} className="account-change-controls"><legend>Proposed account details</legend>
        {accountFields.map(([field, label]) => <label key={field} htmlFor={`cooperative-${field}`}>{label}{field === 'registration_number' ? ' (optional)' : ''}<input id={`cooperative-${field}`} type={field === 'email' ? 'email' : field === 'contact_number' ? 'tel' : 'text'} required={field !== 'registration_number'} maxLength={field === 'contact_number' ? 40 : 255} value={values[field]} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))} /></label>)}
        <ProfilePhotoInput user={user} file={files.profile_photo} onFile={(file) => setFiles((current) => ({ ...current, profile_photo: file }))} remove={removePhoto} onRemove={setRemovePhoto} disabled={saving} approvalRequired />
        <h4>Replace verification documents</h4>
        <p>Attach only the files you need to replace. PDF, JPG, or PNG, up to 5 MB each.</p>
        {liaisonChanged && <p className="account-change-info">Changing the liaison requires a new board resolution and the new representative’s valid ID.</p>}
        {accountDocuments.map(([field, label]) => <label key={field} htmlFor={`cooperative-${field}`}>{label}{liaisonChanged && ['board_resolution', 'representative_id'].includes(field) ? ' (required)' : ' (optional)'}<input id={`cooperative-${field}`} type="file" accept=".pdf,.jpg,.jpeg,.png" required={liaisonChanged && ['board_resolution', 'representative_id'].includes(field)} onChange={(event) => {
          const file = event.target.files[0]
          if (file && file.size > 5 * 1024 * 1024) { setError(`${label} must be 5 MB or smaller.`); event.target.value = ''; setFiles((current) => ({ ...current, [field]: null })); return }
          setError(''); setFiles((current) => ({ ...current, [field]: file }))
        }} /></label>)}
        <label htmlFor="cooperative-change-reason">Reason for changes (required)<textarea id="cooperative-change-reason" required maxLength={5000} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain the liaison change or why you are replacing a document." /></label>
        <label htmlFor="cooperative-current-password">Current password<input id="cooperative-current-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <div className="account-change-actions"><button type="button" className="dash-button dash-outline" onClick={() => { setEditing(false); setError(''); setPassword(''); setFiles({}) }}>Cancel</button><button type="submit" className="dash-button dash-primary" disabled={!reason.trim()}>{saving ? 'Submitting…' : 'Submit for administrator approval'}</button></div>
      </fieldset>
    </form>}
    {user.account_change && <AccountChangeSummary change={user.account_change} />}
    <AccountAuditTrail events={user.account_audit_trail || []} />
  </div>
}
