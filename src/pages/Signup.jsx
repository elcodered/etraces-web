import { useEffect, useRef, useState } from 'react'
import AuthHeader from '../components/AuthHeader.jsx'
import { api } from '../lib/auth'
import './Login.css'
import './Signup.css'

const initialValues = {
  cooperativeName: '', registrationNumber: '', firstName: '', middleName: '', lastName: '',
  email: '', contact: '', password: '', confirmPassword: '',
}

const documentFields = [
  { name: 'boardResolution', label: 'Cooperative Board Resolution', hint: 'Upload the board resolution authorizing the representative to act on behalf of your cooperative.' },
  { name: 'representativeId', label: 'Authorized Representative’s Valid ID', hint: 'Provide a clear copy of a valid ID showing the representative’s name and photo.' },
  { name: 'cooperativeDocument', label: 'Cooperative Registration / Accreditation', hint: 'Provide your cooperative’s registration certificate or accreditation document.' },
]
const maxDocumentSize = 5 * 1024 * 1024

function validate(values, documents) {
  const errors = {}
  if (!values.cooperativeName.trim()) errors.cooperativeName = 'Enter your cooperative name'
  if (!values.firstName.trim()) errors.firstName = 'Enter the representative’s first name'
  if (!values.lastName.trim()) errors.lastName = 'Enter the representative’s last name'
  for (const name of ['firstName', 'middleName', 'lastName']) {
    if (values[name].trim().length > 80) errors[name] = 'Use no more than 80 characters'
  }
  if (!values.email.trim()) {
    errors.email = 'Enter your official email address'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address'
  }
  if (!values.contact.trim()) {
    errors.contact = 'Enter a contact number'
  } else if (!/^[+\d\s().-]+$/.test(values.contact) || !/^\d{7,15}$/.test(values.contact.replace(/\D/g, ''))) {
    errors.contact = 'Enter a valid contact number'
  }
  for (const { name } of documentFields) {
    const file = documents[name]
    if (!file) {
      errors[name] = 'Choose a document for verification'
    } else if (!/\.(pdf|jpe?g|png)$/i.test(file.name) || (file.type && !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type))) {
      errors[name] = 'Choose a PDF, JPG, or PNG file'
    } else if (file.size === 0) {
      errors[name] = 'This file is empty. Choose another document'
    } else if (file.size > maxDocumentSize) {
      errors[name] = 'Choose a file no larger than 5 MB'
    }
  }
  if (values.password.length < 8) errors.password = 'Use at least 8 characters'
  if (!values.confirmPassword) {
    errors.confirmPassword = 'Confirm your password'
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match'
  }
  return errors
}

export default function Signup() {
  const [values, setValues] = useState(initialValues)
  const [touched, setTouched] = useState({})
  const [visible, setVisible] = useState({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [registered, setRegistered] = useState(false)
  const [documents, setDocuments] = useState({ boardResolution: null, representativeId: null, cooperativeDocument: null })
  const formRef = useRef(null)
  const messageRef = useRef(null)
  const errors = validate(values, documents)

  useEffect(() => {
    document.title = 'Sign up | TRACES Client Access'
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setTouched(Object.fromEntries([...Object.keys(values), ...Object.keys(documents)].map((key) => [key, true])))
    const firstError = Object.keys(errors)[0]
    if (firstError) {
      formRef.current.elements.namedItem(firstError).focus()
      return
    }
    if (submitting || registered) return
    setSubmitting(true)
    try {
      const payload = new FormData()
      const representativeName = [values.firstName, values.middleName, values.lastName].map((part) => part.trim()).filter(Boolean).join(' ')
      payload.append('first_name', values.firstName.trim())
      payload.append('middle_name', values.middleName.trim())
      payload.append('last_name', values.lastName.trim())
      for (const [key, value] of Object.entries({ name: representativeName, cooperative_name: values.cooperativeName, registration_number: values.registrationNumber, email: values.email.trim(), contact_number: values.contact, password: values.password, password_confirmation: values.confirmPassword })) payload.append(key, value)
      payload.append('board_resolution', documents.boardResolution)
      payload.append('representative_id', documents.representativeId)
      payload.append('cooperative_document', documents.cooperativeDocument)
      const result = await api('/auth/register', { method: 'POST', body: payload })
      setRegistered(true)
      setMessage(result.message)
      setValues((current) => ({ ...current, password: '', confirmPassword: '' }))
    } catch (error) { setMessage(error.message) } finally { setSubmitting(false); messageRef.current?.focus() }
  }

  function documentUpload({ name, label, hint }) {
    const file = documents[name]
    const error = touched[name] && errors[name]
    return (
      <div className="cgb-field-group cgb-document-field">
        <label htmlFor={name}>{label}</label>
        <p id={`${name}-hint`} className="cgb-document-description">{hint}</p>
        <div className={`cgb-document-upload${error ? ' cgb-document-invalid' : ''}`}>
          <svg className="cgb-upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M12 16V3m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5" />
          </svg>
          <span className="cgb-document-formats">PDF, JPG or PNG · Maximum 5 MB</span>
          <input
            id={name} name={name} type="file" required
            accept=".pdf,application/pdf,image/jpeg,image/png"
            aria-invalid={Boolean(error)}
            aria-describedby={`${name}-hint${error ? ` ${name}-error` : ''}`}
            onChange={(event) => {
              setDocuments((current) => ({ ...current, [name]: event.target.files?.[0] ?? null }))
              setTouched((current) => ({ ...current, [name]: true }))
              setMessage('')
            }}
            onBlur={() => setTouched((current) => ({ ...current, [name]: true }))}
          />
          {file && (
            <div className="cgb-document-selection">
              <span>{file.name} <small>({(file.size / 1024 / 1024).toFixed(2)} MB)</small></span>
              <button type="button" aria-label={`Remove ${label}`} onClick={() => {
                formRef.current.elements.namedItem(name).value = ''
                setDocuments((current) => ({ ...current, [name]: null }))
                setMessage('')
              }}>Remove</button>
            </div>
          )}
        </div>
        {error && <div id={`${name}-error`} className="cgb-field-error">{error}</div>}
      </div>
    )
  }

  function field(name, label, { type = 'text', autoComplete, optional = false, wide = false, hint } = {}) {
    const error = touched[name] && errors[name]
    const isPassword = type === 'password'
    return (
      <div className={`cgb-field-group${wide ? ' cgb-field-wide' : ''}`}>
        <label htmlFor={name}>{label}{optional && <span className="cgb-optional"></span>}</label>
        <div className={isPassword ? 'cgb-password-field' : undefined}>
          <input
            id={name} name={name} type={isPassword && visible[name] ? 'text' : type}
            className="form-control" autoComplete={autoComplete} required={!optional}
            value={values[name]} minLength={isPassword ? 8 : undefined}
            onChange={(event) => {
              setValues((current) => ({ ...current, [name]: event.target.value }))
              setMessage('')
            }}
            onBlur={() => setTouched((current) => ({ ...current, [name]: true }))}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
          />
          {isPassword && (
            <button
              type="button" className="cgb-password-toggle"
              onClick={() => setVisible((current) => ({ ...current, [name]: !current[name] }))}
              aria-label={`${visible[name] ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
              aria-pressed={Boolean(visible[name])} aria-controls={name}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5C7 5 2.7 7.9 1 12c1.7 4.1 6 7 11 7s9.3-2.9 11-7c-1.7-4.1-6-7-11-7Zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
                {visible[name] && <path d="m3 2 19 19-1.4 1.4-19-19Z" />}
              </svg>
            </button>
          )}
        </div>
        {error && <div id={`${name}-error`} className="cgb-field-error">{error}</div>}
        {!error && hint && <p id={`${name}-hint`} className="cgb-field-hint">{hint}</p>}
      </div>
    )
  }

  return (
    <main className="cgb-login-page cgb-signup-page">
      <section className="cgb-login-card cgb-signup-card" aria-labelledby="signup-title">
        <AuthHeader />
        <div className="cgb-login-body cgb-signup-body">
          <div className="cgb-signup-intro">
            <span className="cgb-access-label">OPERATOR'S REGISTRATION</span>
            <h2 id="signup-title">TRACES Client Access</h2>
            <p>Create an account for your cooperative/corporation.</p>
          </div>
          <div ref={messageRef} tabIndex={-1} role={message ? 'alert' : undefined} className={message ? 'cgb-registration-notice' : undefined}>
            {message}
          </div>
          <form ref={formRef} onSubmit={handleSubmit} noValidate hidden={registered}>
            <fieldset className="cgb-signup-section">
              <legend><span>01</span> Operator's Details</legend>
              <div className="cgb-signup-grid">
                {field('cooperativeName', 'Registered Cooperative/Corporation Name', { autoComplete: 'organization', wide: true })}
                {field('registrationNumber', 'Cooperative/Corporation Registration / Accreditation Number', { optional: true, wide: true })}
                <div className="cgb-field-wide" role="group" aria-labelledby="representative-label">
                  <p id="representative-label" className="cgb-representative-label">Authorized Representative</p>
                  <div className="cgb-representative-grid">
                    {field('firstName', 'First Name', { autoComplete: 'given-name' })}
                    {field('middleName', 'Middle Name (optional)', { autoComplete: 'additional-name', optional: true })}
                    {field('lastName', 'Last Name', { autoComplete: 'family-name' })}
                  </div>
                </div>
                {field('email', 'Official Email Address', { type: 'email', autoComplete: 'email' })}
                {field('contact', 'Contact Number', { type: 'tel', autoComplete: 'tel' })}
              </div>
            </fieldset>
            <fieldset className="cgb-signup-section">
              <legend><span>02</span> Verification documents</legend>
              <p className="cgb-verification-intro">Provide all three documents to verify your cooperative and the authority of its representative.</p>
              <div className="cgb-document-list">
                {documentFields.map((document) => <div key={document.name}>{documentUpload(document)}</div>)}
              </div>
            </fieldset>
            <fieldset className="cgb-signup-section">
              <legend><span>03</span> Account security</legend>
              <div className="cgb-signup-grid">
                {field('password', 'Create Password', { type: 'password', autoComplete: 'new-password', hint: 'Use at least 8 characters.' })}
                {field('confirmPassword', 'Confirm Password', { type: 'password', autoComplete: 'new-password' })}
              </div>
            </fieldset>
            <button type="submit" className="cgb-login-button cgb-create-account" disabled={submitting}>{submitting ? 'Submitting registration…' : 'Sign up'}</button>
          </form>
          <div className="cgb-auth-footer cgb-signup-footer">
            <p>Already have an account? <a href="/login">Sign in</a></p>
          </div>
        </div>
      </section>
    </main>
  )
}
