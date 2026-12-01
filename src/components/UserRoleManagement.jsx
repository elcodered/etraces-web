import { useEffect, useState } from 'react'
import { api, useAuth } from '../lib/auth'
import './UserRoleManagement.css'

const emptyAccount = { first_name: '', middle_name: '', last_name: '', email: '', username: '', password: '', password_confirmation: '', role: 'inspector' }

export default function UserRoleManagement({ onUpdated }) {
  const administrator = useAuth()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [editing, setEditing] = useState(null)
  const [nextRole, setNextRole] = useState('')
  const [saving, setSaving] = useState(false)
  const [creatingAccount, setCreatingAccount] = useState(false)
  const [account, setAccount] = useState({ ...emptyAccount })
  const [showPasswords, setShowPasswords] = useState(false)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState({ label: '', description: '', access_role: 'inspector' })

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      setLoading(true); setError('')
      api(`/admin/users?${new URLSearchParams({ search, role, page })}`)
        .then((data) => { if (active) setResult(data) })
        .catch((failure) => { if (active) setError(failure.message) })
        .finally(() => { if (active) setLoading(false) })
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [search, role, page, revision])

  async function saveRole(event) {
    event.preventDefault()
    setSaving(true); setError(''); setFeedback('')
    try {
      const data = await api(`/admin/users/${editing.id}/role`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: nextRole }),
      })
      setFeedback(`${editing.name}: ${data.message}`)
      setEditing(null); setRevision((value) => value + 1)
      onUpdated?.()
    } catch (failure) { setError(failure.message) } finally { setSaving(false) }
  }

  function closeAccount() {
    setCreatingAccount(false); setAccount({ ...emptyAccount }); setShowPasswords(false); setError('')
  }

  async function createAccount(event) {
    event.preventDefault()
    setSaving(true); setError(''); setFeedback('')
    try {
      const data = await api('/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(account) })
      closeAccount(); setFeedback(`${data.user.name} (${data.user.username}): ${data.message}`)
      setSearch(''); setRole(''); setPage(1); setLoading(true); setRevision((value) => value + 1)
    } catch (failure) { setError(failure.message) } finally { setSaving(false) }
  }

  async function createRole(event) {
    event.preventDefault()
    setSaving(true); setError(''); setFeedback('')
    try {
      const data = await api('/admin/roles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) })
      setResult((current) => ({ ...current, roles: [...current.roles, data.role] }))
      setFeedback(data.message); setCreating(false)
      setDraft({ label: '', description: '', access_role: 'inspector' })
    } catch (failure) { setError(failure.message) } finally { setSaving(false) }
  }

  const roles = result?.roles || []
  const accessRole = (value) => roles.find((item) => item.value === value)?.access_role || value
  const label = (value) => roles.find((item) => item.value === value)?.label || value
  const users = result?.users

  return <section className="user-roles" aria-label="User role management">
    <div className="user-role-actions">
      <button type="button" className="dash-button dash-primary" disabled={saving || loading || !!editing} onClick={() => { setCreatingAccount(true); setCreating(false); setError(''); setFeedback('') }}>Create role / staff login</button>
      <button type="button" className="dash-button" disabled={saving || loading || !!editing} onClick={() => { closeAccount(); setCreating(true); setFeedback('') }}>Add access profile</button>
    </div>
    <p>Create a staff login with a username and password, then select their role. You can also change the role of an existing account.</p>
    <div className="user-role-cards">{roles.map((item) => <article key={item.value}>
      <h2>{item.label}</h2><p>{item.description}</p>{!item.system && <small>Access profile: {label(item.access_role)}</small>}
    </article>)}</div>
    <p>Assign a role to an existing eTraces account. Staff access requires an approved account. Your own role can be changed by another administrator.</p>
    <div className="user-role-filters">
      <label>Search users<input type="search" maxLength={255} placeholder="Name, username, email, or cooperative" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); setLoading(true) }} /></label>
      <label>Role<select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); setLoading(true) }}><option value="">All roles</option>{roles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
    </div>
    {error && <p className="admin-feedback" role="alert">{error} {!editing && <button type="button" onClick={() => { setLoading(true); setRevision((value) => value + 1) }}>Retry</button>}</p>}
    {feedback && <p className="admin-feedback" role="status">{feedback}</p>}
    {creatingAccount && <form className="user-role-editor" onSubmit={createAccount} aria-label="Create role and staff login">
      <h2>Create role and staff login</h2>
      <div className="user-role-fields">
        {[['first_name', 'First name', 'given-name', true], ['middle_name', 'Middle name (optional)', 'additional-name', false], ['last_name', 'Last name', 'family-name', true]].map(([key, title, complete, required]) => <label key={key}>{title}<input name={key} required={required} maxLength={80} autoComplete={complete} disabled={saving} value={account[key]} onChange={(event) => setAccount({ ...account, [key]: event.target.value })} /></label>)}
        <label>Email<input name="email" type="email" required maxLength={255} autoComplete="email" disabled={saving} value={account.email} onChange={(event) => setAccount({ ...account, email: event.target.value })} /></label>
        <label>Username<input name="username" required minLength={3} maxLength={50} pattern="[A-Za-z0-9_.\-]+" autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={saving} value={account.username} onChange={(event) => setAccount({ ...account, username: event.target.value })} /><small>3–50 letters, numbers, periods, underscores, or hyphens.</small></label>
        <label>Role<select name="role" required disabled={saving} value={account.role} onChange={(event) => setAccount({ ...account, role: event.target.value })}>{roles.filter((item) => item.access_role !== 'client').map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label>Password<input name="password" type={showPasswords ? 'text' : 'password'} required minLength={8} maxLength={255} autoComplete="new-password" disabled={saving} value={account.password} onChange={(event) => setAccount({ ...account, password: event.target.value })} /><small>At least 8 characters.</small></label>
        <label>Confirm password<input name="password_confirmation" type={showPasswords ? 'text' : 'password'} required minLength={8} maxLength={255} autoComplete="new-password" disabled={saving} value={account.password_confirmation} onChange={(event) => setAccount({ ...account, password_confirmation: event.target.value })} /></label>
      </div>
      <button type="button" className="admin-link" aria-pressed={showPasswords} onClick={() => setShowPasswords((current) => !current)}>{showPasswords ? 'Hide passwords' : 'Show passwords'}</button>
      <p>{roles.find((item) => item.value === account.role)?.description} The new staff account can sign in immediately.</p>
      <div className="user-role-actions"><button className="dash-button dash-primary" disabled={saving || !account.first_name.trim() || !account.last_name.trim() || !account.username.trim() || account.password !== account.password_confirmation}>{saving ? 'Creating…' : 'Create staff login'}</button><button type="button" className="dash-button" disabled={saving} onClick={closeAccount}>Cancel</button></div>
    </form>}
    {creating && <form className="user-role-editor" onSubmit={createRole} aria-label="Create access profile">
      <h2>Add an access profile</h2>
      <label>Profile name<input required maxLength={80} value={draft.label} disabled={saving} onChange={(event) => setDraft({ ...draft, label: event.target.value })} placeholder="e.g. Vehicle Inspection Team" /></label>
      <label>Description<input maxLength={500} value={draft.description} disabled={saving} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
      <label>Access profile<select value={draft.access_role} disabled={saving} onChange={(event) => setDraft({ ...draft, access_role: event.target.value })}>{roles.filter((item) => item.system).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <p>{roles.find((item) => item.value === draft.access_role)?.description} This role inherits all permissions in this profile.</p>
      <div className="user-role-actions"><button className="dash-button dash-primary" disabled={saving || !draft.label.trim()}>{saving ? 'Creating…' : 'Add access profile'}</button><button className="dash-button" type="button" disabled={saving} onClick={() => { setCreating(false); setError('') }}>Cancel</button></div>
    </form>}
    {editing && <form className="user-role-editor" onSubmit={saveRole} aria-label={`Change role for ${editing.name}`}>
      <h2>Change role for {editing.name}</h2><p>{editing.email} · Current role: {label(editing.role)}</p>
      <label>New role<select value={nextRole} disabled={saving} onChange={(event) => setNextRole(event.target.value)}>{roles.map((item) => <option key={item.value} value={item.value} disabled={item.access_role !== 'client' && editing.status !== 'approved'}>{item.label}</option>)}</select></label>
      <p>{roles.find((item) => item.value === nextRole)?.description}</p>
      {accessRole(nextRole) === 'admin' && <p>This grants full administration access, including the ability to change other users’ roles.</p>}
      {accessRole(nextRole) === 'client' && accessRole(editing.role) !== 'client' && <p>The account will return to pending cooperative review and cannot sign in until approved.</p>}
      <div className="user-role-actions"><button className="dash-button dash-primary" disabled={saving || nextRole === editing.role}>{saving ? 'Saving…' : 'Confirm role change'}</button><button className="dash-button" type="button" disabled={saving} onClick={() => { setEditing(null); setError('') }}>Cancel</button></div>
    </form>}
    <div className="user-role-table" aria-busy={loading}>
      {loading ? <p role="status">Loading users…</p> : error && !users ? null : !users?.data.length ? <p>No matching users. Try another search or role.</p> : <table className="admin-table"><thead><tr><th>User</th><th>Cooperative</th><th>Role</th><th>Account status</th><th>Action</th></tr></thead><tbody>{users.data.map((user) => <tr key={user.id}>
        <td><strong>{user.name}{user.id === administrator.id ? ' (you)' : ''}</strong>{user.username && <small>Username: {user.username}</small>}<small>{user.email}</small></td><td>{user.cooperative_name || '—'}</td><td>{label(user.role)}</td><td>{user.status.replaceAll('_', ' ')}</td>
        <td><button className="admin-link" type="button" disabled={saving || user.id === administrator.id} onClick={() => { closeAccount(); setCreating(false); setEditing(user); setNextRole(user.role); setError(''); setFeedback('') }}>Change role</button>{user.status !== 'approved' && <small>Cooperative approval required for staff access</small>}</td>
      </tr>)}</tbody></table>}
    </div>
    {users && <div className="user-role-pagination"><span>{users.total} users · Page {users.current_page} of {users.last_page}</span><button className="dash-button" type="button" disabled={loading || page <= 1} onClick={() => { setPage(page - 1); setLoading(true) }}>Previous</button><button className="dash-button" type="button" disabled={loading || page >= users.last_page} onClick={() => { setPage(page + 1); setLoading(true) }}>Next</button></div>}
  </section>
}
