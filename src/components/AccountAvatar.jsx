import { useState } from 'react'
import './ProfilePhoto.css'

export default function AccountAvatar({ user, source, large = false, decorative = true, className = '' }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const photoUrl = source === undefined ? user.profile_photo_url : source
  const initials = (user.name || user.cooperative_name || 'Account').trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  return <span className={`account-avatar${large ? ' account-avatar-large' : ''} ${className}`} aria-hidden={decorative ? true : undefined} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : `${user.name || 'Account'} profile picture`}>
    {photoUrl && photoUrl !== failedUrl ? <img src={photoUrl} alt="" onError={() => setFailedUrl(photoUrl)} /> : initials}
  </span>
}
