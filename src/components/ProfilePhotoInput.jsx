import { useEffect, useId, useRef, useState } from 'react'
import AccountAvatar from './AccountAvatar.jsx'
import './ProfilePhoto.css'

export default function ProfilePhotoInput({ user, file, onFile, remove, onRemove, disabled = false, approvalRequired = false }) {
  const id = useId()
  const input = useRef(null)
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!file) {
      if (input.current) input.current.value = ''
      if (preview) URL.revokeObjectURL(preview)
    }
    return () => { if (preview) URL.revokeObjectURL(preview) }
  }, [file, preview])
  function select(event) {
    const next = event.target.files[0] || null
    if (next && (!['image/jpeg', 'image/png'].includes(next.type) || next.size > 2 * 1024 * 1024)) {
      setError('Choose a JPG or PNG image, up to 2 MB.'); event.target.value = ''; setPreview(null); onFile(null); return
    }
    setError(''); setPreview(next ? URL.createObjectURL(next) : null); onFile(next)
    if (next) onRemove(false)
  }
  return <section className="profile-photo-input" aria-labelledby={`${id}-title`}>
    <h3 id={`${id}-title`}>Profile picture</h3>
    <div className="profile-photo-preview"><AccountAvatar user={user} source={remove ? null : file ? preview : undefined} large decorative={false} /><p>{remove ? 'Your initials will be shown after removal.' : file ? 'Preview of your new picture.' : approvalRequired ? 'Use a clear photo or your cooperative’s logo.' : 'Use a clear photo so your account is easy to recognize.'}</p></div>
    <label htmlFor={`${id}-file`}>{user.profile_photo_url ? 'Choose a replacement picture' : 'Choose a picture'}</label>
    <input ref={input} id={`${id}-file`} type="file" accept="image/jpeg,image/png" disabled={disabled || remove} onChange={select} aria-describedby={`${id}-hint`} />
    <p id={`${id}-hint`} className="profile-photo-hint">JPG or PNG, up to 2 MB and 4096 × 4096 pixels. Pictures are displayed in a circle.{approvalRequired ? ' Changes take effect after administrator approval.' : ''}</p>
    {user.profile_photo_url && <label className="profile-photo-remove"><input type="checkbox" checked={remove} disabled={disabled} onChange={(event) => { onRemove(event.target.checked); onFile(null); setPreview(null); setError('') }} />Remove current picture</label>}
    {error && <p role="alert" className="profile-photo-error">{error}</p>}
  </section>
}
