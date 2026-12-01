import { useEffect, useRef, useState } from 'react'
import seal from '../assets/images/Butuan_logo.png'
import Icon from '../components/PortalIcon.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import EditProfileDialog from '../components/EditProfileDialog.jsx'
import ChangePasswordDialog from '../components/ChangePasswordDialog.jsx'
import ComplaintManagement from '../components/ComplaintManagement.jsx'
import { signOut, useAuth } from '../lib/auth'
import './Dashboard.css'
import './AdminDashboard.css'
import './PacdDashboard.css'

export default function PacdDashboard() {
  const user = useAuth()
  const passwordDialog = useRef(null)
  const profileDialog = useRef(null)
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  useEffect(() => { document.title = 'PACD Complaints Dashboard | TRACES' }, [])
  async function logout() {
    if (loggingOut) return
    setLoggingOut(true); setLogoutError('')
    try { await signOut('/pacd/login') } catch (exception) { setLogoutError(exception.message); setLoggingOut(false) }
  }
  return <div className="traces-dashboard pacd-dashboard">
    <a className="dash-skip" href="#pacd-main">Skip to complaints dashboard</a>
    <header className="pacd-header"><div className="pacd-header-inner"><a className="dash-brand" href="/pacd/dashboard"><span className="dash-seal"><img src={seal} alt="City Government of Butuan seal" /></span><span><strong>TRACES <span className="dash-brand-divider">/</span> PACD</strong><small>Public Assistance and Complaints Desk</small></span></a><div className="pacd-account"><span><small>PACD PERSONNEL</small><strong>{user.name}</strong><span>{user.email}</span></span><button className="dash-button dash-outline" type="button" disabled={loggingOut} onClick={logout}><Icon name="logout" />{loggingOut ? 'Signing out…' : 'Sign out'}</button></div></div></header>
    <main id="pacd-main" className="pacd-main"><div className="pacd-page-heading"><div><span className="dash-eyebrow">CTTMD-PACD · E-SUMBONG</span><h1>Your complaints desk</h1><p>See how many concerns need attention, review evidence and update the current processing stage.</p></div><div className="pacd-tools"><a href="/e-sumbong/track" className="dash-button dash-outline">Public complaint tracker <Icon name="arrow" /></a><button className="pacd-password-button" type="button" onClick={() => profileDialog.current.showModal()}>Edit profile</button><button className="pacd-password-button" type="button" onClick={() => passwordDialog.current.showModal()}>Change password</button></div></div>
      {logoutError && <p className="sumbong-error" role="alert">{logoutError}</p>}
      <ComplaintManagement apiBase="/pacd/complaints" showWorkload />
    </main>
    <footer className="pacd-footer"><span>City Government of Butuan · CTTMD-PACD</span><ThemeToggle /></footer>
    <EditProfileDialog dialogRef={profileDialog} />
    <ChangePasswordDialog dialogRef={passwordDialog} apiPath="/pacd/password" loginPath="/pacd/login" accountLabel="PACD PERSONNEL ACCOUNT" />
  </div>
}
