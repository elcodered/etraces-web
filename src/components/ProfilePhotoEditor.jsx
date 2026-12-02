import { useState } from 'react'
import { api, useAuth, useUpdateAuth } from '../lib/auth'
import ProfilePhotoInput from './ProfilePhotoInput.jsx'
import './ProfilePhoto.css'

export default function ProfilePhotoEditor({ disabled = false, onBusyChange }) {
  const user = useAuth()
  const updateAuth = useUpdateAuth()
  const [file, setFile] = useState(null)
  const [remove, setRemove] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  async function save() {
    if (saving || disabled || (!file && !remove)) return
    setSaving(true); onBusyChange?.(true); setError(''); setMessage('')
    try {
      const body = new FormData()
      if (file) body.append('profile_photo', file)
      const result = await api('/auth/profile-photo', remove ? { method: 'DELETE' } : { method: 'POST', body })
      updateAuth(result.user); setFile(null); setRemove(false); setMessage(result.message)
    } catch (failure) { setError(failure.message) } finally { setSaving(false); onBusyChange?.(false) }
  }
  return <section className="profile-photo-editor">
    <ProfilePhotoInput user={user} file={file} onFile={(next) => { setFile(next); setMessage(''); setError('') }} remove={remove} onRemove={setRemove} disabled={disabled || saving} />
    <button type="button" className="dash-button dash-outline" disabled={disabled || saving || (!file && !remove)} onClick={save}>{saving ? 'Saving picture…' : remove ? 'Remove picture' : 'Save picture'}</button>
    {error && <p role="alert" className="profile-photo-error">{error}</p>}
    {message && <p role="status" className="profile-photo-success">{message}</p>}
  </section>
}
