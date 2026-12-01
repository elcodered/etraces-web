import { useEffect, useState } from 'react'
import { api } from '../lib/auth'
import { createUuid } from '../lib/uuid.js'
import { paymentPurposes, paymentKinds, allowsBulkMatrices, kindsForPurpose, paymentMoney, paymentDate, paymentStatus, currentOrderDocuments, paymentQuote, applicationMatchesPayment } from '../lib/paymentOrders.js'
import DocumentPreview from './DocumentPreview.jsx'
import './PaymentOrders.css'

export function PaymentFeeTable({ lines, confirmed = false }) {
  if (!lines.length) return null
  const total = lines.reduce((sum, line) => sum + line.amount_cents, 0)
  return <div className="payment-table-scroll"><table className="payment-fees"><caption>{confirmed ? 'Issued fee breakdown' : 'Fee breakdown based on requested quantity'}</caption><thead><tr><th scope="col">Fee</th><th scope="col">Qty.</th><th scope="col">Rate</th><th scope="col">Amount</th></tr></thead><tbody>{lines.map((line) => <tr key={line.code || line.label}><th scope="row">{line.label}</th><td>{line.quantity}</td><td>{paymentMoney(line.unit_cents)}</td><td>{paymentMoney(line.amount_cents)}</td></tr>)}</tbody><tfoot><tr><th scope="row" colSpan={3}>Total</th><td>{paymentMoney(total)}</td></tr></tfoot></table></div>
}

function SupportingUpload({ disabled, onChange, label = 'Supporting documents' }) {
  return <label>{label}<input type="file" multiple required disabled={disabled} accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => onChange(Array.from(event.target.files))} /><small>Upload 1–3 files. PDF, JPG, or PNG, up to 5 MB each.</small></label>
}

function validateFiles(files) {
  if (!files.length || files.length > 3) throw new Error('Select 1–3 supporting documents.')
  if (files.some((file) => file.size > 5 * 1024 * 1024 || !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type))) throw new Error('Choose PDF, JPG, or PNG files up to 5 MB each.')
}

function PaymentOrderRequest({ applications, options, onSaved, onCancel }) {
  const [purpose, setPurpose] = useState('')
  const [kind, setKind] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [applicationId, setApplicationId] = useState('')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [files, setFiles] = useState([])
  const [submissionKey] = useState(createUuid)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lines = paymentQuote(kind, quantity, options)
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      validateFiles(files)
      const body = new FormData()
      body.append('submission_key', submissionKey); body.append('kind', kind); body.append('matrix_quantity', allowsBulkMatrices(kind) ? quantity : '1'); body.append('notes', notes.trim())
      if (applicationId) body.append('application_id', applicationId)
      else body.append('application_reference', reference.trim())
      files.forEach((file) => body.append('documents[]', file))
      const result = await api('/payment-orders', { method: 'POST', body })
      onSaved(result.order, result.message)
    } catch (failure) { setError(failure.message) } finally { setBusy(false) }
  }
  return <section className="payment-request"><h2>Request issuance of an Order of Payment</h2><p>Choose the payment purpose, enter the application reference, and upload the documents the issuer needs to review.</p>
    <form onSubmit={submit}><fieldset disabled={busy}><legend>Payment request details</legend>
      <label htmlFor="payment-purpose">Payment purpose<select id="payment-purpose" required value={purpose} onChange={(event) => { setPurpose(event.target.value); setQuantity('1'); setKind(''); setApplicationId(''); setFiles([]) }}><option value="">Select payment purpose</option>{Object.entries(paymentPurposes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      {purpose && <label htmlFor="payment-kind">Transaction<select id="payment-kind" required value={kind} onChange={(event) => { setKind(event.target.value); setQuantity('1'); setApplicationId(''); setFiles([]) }}><option value="">Select transaction</option>{kindsForPurpose(purpose).map((key) => <option key={key} value={key}>{paymentKinds[key]}</option>)}</select></label>}
      {kind && <>{allowsBulkMatrices(kind) && <label htmlFor="payment-quantity">Number of fare matrices<input id="payment-quantity" type="number" min="1" max="10000" step="1" required value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>}
        <p>{allowsBulkMatrices(kind) ? 'First fare matrix: ₱100. Each additional fare matrix: ₱50. No Franchise Verification Fee for this transaction.' : 'One fare matrix (₱100) and one Franchise Verification Fee (₱50) per application. Submit a separate request for each application; bulk quantities are unavailable for MTOP Registration and Renewal.'}</p>
        <PaymentFeeTable lines={lines} />
        <label htmlFor="payment-application">Link an online application (optional)<select id="payment-application" value={applicationId} onChange={(event) => setApplicationId(event.target.value)}><option value="">Enter a paper / external application reference instead</option>{applications.filter((app) => applicationMatchesPayment(app, kind)).map((app) => <option key={app.id} value={app.id}>{app.reference} · {app.type}</option>)}</select></label>
        {!applicationId && <label htmlFor="payment-reference">Application reference<input id="payment-reference" required maxLength={120} value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Enter the reference shown on your application" /></label>}
        <SupportingUpload key={kind} onChange={setFiles} />
        <label htmlFor="payment-notes">Notes for the issuer (optional)<textarea id="payment-notes" maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      </>}
      {error && <p className="payment-error" role="alert">{error}</p>}
      <div className="payment-actions"><button type="button" className="dash-button dash-outline" onClick={onCancel}>Cancel</button><button type="submit" className="dash-button dash-primary" disabled={!kind || !files.length}>{busy ? 'Submitting…' : 'Submit documents for issuance'}</button></div>
    </fieldset></form>
  </section>
}

function PaymentOrderDetail({ order, staff, onSaved, onBack }) {
  const [preview, setPreview] = useState(null)
  const [approved, setApproved] = useState([])
  const [action, setAction] = useState(order.receipt_status === 'submitted' ? 'verify_payment' : 'approve_and_issue')
  const [reason, setReason] = useState('')
  const [basis, setBasis] = useState('')
  const [files, setFiles] = useState([])
  const [receiptNumber, setReceiptNumber] = useState('')
  const [paidOn, setPaidOn] = useState('')
  const [amount, setAmount] = useState(order.total_cents ? (order.total_cents / 100).toFixed(2) : '')
  const [quantity, setQuantity] = useState(String(order.matrix_quantity))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = currentOrderDocuments(order)
  const old = order.documents.filter((file) => !current.some((item) => item.id === file.id))
  const latestReceipt = order.receipts.at(-1)
  const canReview = staff && (order.issuance_status === 'requested' || order.receipt_status === 'submitted')
  const canSubmitReceipt = !staff && order.issuance_status === 'issued' && ['none', 'needs_correction'].includes(order.receipt_status)
  const canReplaceDocuments = !staff && order.issuance_status === 'needs_correction'
  const reasonRequired = canReview || canReplaceDocuments
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    try {
      let result
      if (staff) {
        result = await api(`/payment-orders/${order.reference}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, version: order.version, reason: reason.trim(), ...(action === 'approve_and_issue' ? { approved_document_ids: approved, fee_basis: basis.trim() || null } : {}) }) })
      } else {
        const body = new FormData()
        body.append('version', String(order.version))
        if (canReplaceDocuments) {
          validateFiles(files); body.append('reason', reason.trim()); body.append('matrix_quantity', allowsBulkMatrices(order.kind) ? quantity : '1')
          files.forEach((file) => body.append('documents[]', file))
        } else {
          validateFiles(files)
          body.append('receipt_number', receiptNumber.trim()); body.append('paid_on', paidOn); body.append('amount', amount); body.append('receipt', files[0])
        }
        result = await api(`/payment-orders/${order.reference}/${canReplaceDocuments ? 'documents' : 'receipt'}`, { method: 'POST', body })
      }
      onSaved(result.order, result.message)
    } catch (failure) { setError(failure.message) } finally { setBusy(false) }
  }
  const fileList = (documents, selectable = false) => <ul className="payment-file-list">{documents.map((file) => <li key={file.id}><div>{selectable ? <label className="payment-file-approval"><input type="checkbox" disabled={busy} checked={approved.includes(file.id)} onChange={(event) => setApproved((items) => event.target.checked ? [...items, file.id] : items.filter((id) => id !== file.id))} />Approve {file.filename}</label> : <strong>{file.filename}</strong>}<small>Uploaded {paymentDate(file.uploaded_at)}</small></div><button type="button" className="dash-button dash-outline" onClick={() => setPreview({ ...file, label: file.filename })}>Preview</button></li>)}</ul>
  return <section className="payment-detail">
    <button type="button" className="admin-link" onClick={onBack}>← Back to requests</button>
    <header className="payment-detail-heading"><div><h2>{order.order_number || order.reference}</h2><p>{order.kind_label}</p><p>{order.cooperative_name} · Application {order.application_reference}</p></div><span className="payment-status">{paymentStatus(order)}</span></header>
    <div className="payment-notification" role="status"><strong>{paymentStatus(order)}</strong><p>{order.receipt_status === 'verified' ? `Payment verified by ${order.verified_by} on ${paymentDate(order.verified_at)}.` : order.receipt_status === 'submitted' ? 'Your receipt has been received. Staff will reconcile it before confirming payment.' : order.issuance_status === 'issued' ? 'The documents were approved and the numbered Order of Payment is ready to download or print.' : order.issuance_status === 'needs_correction' ? 'Please address the correction instructions and upload updated documents.' : 'The documents have been submitted and are awaiting issuer review. The order becomes available after approval.'}</p>{order.correction_notes && <p><strong>Required correction:</strong> {order.correction_notes}</p>}</div>
    <ol className="payment-milestones"><li><strong>Request submitted</strong><small>{paymentDate(order.created_at)}</small></li><li><strong>Order issued</strong><small>{order.issued_at ? `${order.issued_by} · ${paymentDate(order.issued_at)}` : 'Awaiting document approval'}</small></li><li><strong>Receipt submitted</strong><small>{order.receipt_submitted_at ? paymentDate(order.receipt_submitted_at) : 'Awaiting official receipt'}</small></li><li><strong>Payment verified</strong><small>{order.verified_at ? paymentDate(order.verified_at) : 'Not yet verified'}</small></li></ol>
    {order.print_url && <div className="payment-actions"><a className="dash-button dash-primary" href={order.print_url} target="_blank" rel="noreferrer">Print / Save as PDF</a><a className="dash-button dash-outline" href={order.download_url}>Download order (.html)</a></div>}
    <PaymentFeeTable lines={order.fee_lines.length ? order.fee_lines : order.quoted_fee_lines} confirmed={Boolean(order.issued_at)} />
    <p className="payment-treasury-note">Pay at the City Treasury Department, then submit your official receipt here for verification. <strong>E-payment is coming soon.</strong></p>
    {order.request_notes && <p><strong>Applicant’s notes:</strong> {order.request_notes}</p>}
    {order.documents_approved_at && <p>Documents approved by {order.documents_approved_by} · {paymentDate(order.documents_approved_at)}</p>}
    <h3>Submitted documents</h3>{fileList(current, staff && order.issuance_status === 'requested')}
    {!!old.length && <details><summary>Earlier document submissions ({old.length})</summary>{fileList(old)}</details>}
    {latestReceipt && <><h3>Official receipt</h3><p>{latestReceipt.receipt_number} · Paid {latestReceipt.paid_on} · {paymentMoney(latestReceipt.amount_cents)}</p>{fileList([latestReceipt])}</>}
    {order.receipts.length > 1 && <details><summary>Earlier receipts ({order.receipts.length - 1})</summary>{fileList(order.receipts.slice(0, -1))}</details>}
    {(canReview || canSubmitReceipt || canReplaceDocuments) && <form className="payment-action-form" onSubmit={submit}><fieldset disabled={busy}><legend>{staff ? order.receipt_status === 'submitted' ? 'Verify submitted payment' : 'Review documents and issue order' : canReplaceDocuments ? 'Submit corrected documents' : 'Submit official receipt'}</legend>
      {staff && <label htmlFor="payment-staff-action">Action<select id="payment-staff-action" value={action} onChange={(event) => setAction(event.target.value)}>{order.receipt_status === 'submitted' ? <><option value="verify_payment">Verify payment</option><option value="reject_receipt">Request receipt correction</option></> : <><option value="approve_and_issue">Approve documents and generate Order of Payment</option><option value="request_correction">Request document correction</option></>}</select></label>}
      {staff && action === 'approve_and_issue' && <><p>Preview and approve every current document above. The order number and fixed fee breakdown are generated after approval.</p><label htmlFor="payment-fee-basis">Fee ordinance / reference (optional)<input id="payment-fee-basis" maxLength={1000} value={basis} onChange={(event) => setBasis(event.target.value)} /></label></>}
      {canReplaceDocuments && <>{allowsBulkMatrices(order.kind) && <label>Number of fare matrices<input type="number" required min="1" max="10000" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>}<SupportingUpload onChange={setFiles} label="Corrected supporting documents" /></>}
      {canSubmitReceipt && <><label>Official receipt number<input required maxLength={100} value={receiptNumber} onChange={(event) => setReceiptNumber(event.target.value)} /></label><label>Date paid<input type="date" required value={paidOn} onChange={(event) => setPaidOn(event.target.value)} /></label><label>Amount paid (PHP)<input type="number" required min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} /></label><label>Official receipt<input type="file" required accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => setFiles(Array.from(event.target.files))} /><small>PDF, JPG, or PNG, up to 5 MB.</small></label></>}
      {reasonRequired && <label htmlFor="payment-action-reason">{canReplaceDocuments ? 'Corrections made' : 'Review / verification reason'} (required)<textarea id="payment-action-reason" required maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
      {error && <p className="payment-error" role="alert">{error}</p>}
      <button type="submit" className="dash-button dash-primary" disabled={busy || (reasonRequired && !reason.trim()) || (staff && action === 'approve_and_issue' && current.some((file) => !approved.includes(file.id))) || (!staff && !files.length)}>{busy ? 'Saving…' : staff ? action === 'approve_and_issue' ? 'Approve documents & issue order' : action === 'verify_payment' ? 'Verify payment' : 'Send correction instructions' : canReplaceDocuments ? 'Resubmit documents' : 'Submit receipt for verification'}</button>
    </fieldset></form>}
    <details className="payment-history"><summary>Issuance and payment history ({order.history.length})</summary><ol>{[...order.history].reverse().map((entry) => <li key={entry.id}><strong>{({ requested: 'Request submitted', documents_approved: 'Documents approved', issued: 'Order of Payment issued', request_correction: 'Document correction requested', documents_resubmitted: 'Corrected documents submitted', receipt_submitted: 'Official receipt submitted', reject_receipt: 'Receipt correction requested', verify_payment: 'Payment verified' })[entry.action] || entry.action}</strong><p>{entry.reason}</p><small>{entry.actor} · {paymentDate(entry.at)}</small></li>)}</ol></details>
    {preview && <DocumentPreview document={preview} onClose={() => setPreview(null)} />}
  </section>
}

export default function PaymentOrderWorkspace({ staff = false }) {
  const [orders, setOrders] = useState([])
  const [applications, setApplications] = useState([])
  const [options, setOptions] = useState(null)
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState(null)
  const [creating, setCreating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([api(`/payment-orders?${new URLSearchParams({ page: String(page), search })}`), api('/payment-orders/options'), staff ? Promise.resolve({ applications: [] }) : api('/franchise/applications')]).then(([result, fees, apps]) => {
      if (active) { setOrders(result.orders); setPagination(result.pagination); setOptions(fees); setApplications(apps.applications); setError('') }
    }).catch((failure) => { if (active) setError(failure.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [staff, page, search, revision])
  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('request')
    if (staff || !reference) return
    let active = true
    api(`/payment-orders/${encodeURIComponent(reference)}`).then((result) => { if (active) setSelected(result.order) }).catch((failure) => { if (active) setError(failure.message) })
    return () => { active = false }
  }, [staff])
  function saved(order, notification) {
    setSelected(order); setCreating(false); setMessage(notification); setLoading(true); setRevision((value) => value + 1)
  }
  async function open(order) {
    setError(''); setMessage('')
    try { const result = await api(`/payment-orders/${order.reference}`); setSelected(result.order); setCreating(false) } catch (failure) { setError(failure.message) }
  }
  return <div className="payment-workspace">
    <header className="payment-workspace-heading"><div><h2>Orders of Payment</h2><p>{staff ? 'Review submitted documents, issue numbered orders, and reconcile official receipts.' : 'Request an Order of Payment, download the issued order, and track receipt verification.'}</p></div><div className="payment-actions"><button type="button" className="dash-button dash-outline" onClick={() => { setSelected(null); setLoading(true); setRevision((value) => value + 1) }}>Refresh status</button>{!staff && !creating && <button type="button" className="dash-button dash-primary" onClick={() => { setCreating(true); setSelected(null); setMessage(''); setError('') }}>Request Order of Payment</button>}</div></header>
    {message && <p className="payment-notification" role="status">{message}</p>}
    {error && <p role="alert" className="payment-error">{error} <button type="button" onClick={() => { setLoading(true); setRevision((value) => value + 1) }}>Retry</button></p>}
    {creating && options ? <PaymentOrderRequest applications={applications} options={options} onSaved={saved} onCancel={() => setCreating(false)} /> : selected ? <PaymentOrderDetail key={`${selected.reference}-${selected.version}`} order={selected} staff={staff} onSaved={saved} onBack={() => setSelected(null)} /> : <>
      <label className="payment-search">Search requests<input type="search" maxLength={120} placeholder="Request, order number, application, or cooperative" value={search} onChange={(event) => { setLoading(true); setSearch(event.target.value); setPage(1) }} /></label>
      {loading ? <p role="status">Loading payment requests…</p> : !orders.length ? <div className="payment-empty"><h3>{search ? 'No matching payment requests' : 'No payment requests yet'}</h3><p>{staff ? 'Submitted requests will appear here for document review and issuance.' : 'Use Request Order of Payment to choose your purpose and upload supporting documents.'}</p></div> : <ul className="payment-order-list">{orders.map((order) => <li key={order.reference}><button type="button" onClick={() => open(order)}><span><strong>{order.order_number || order.reference}</strong><small>{order.kind_label}</small><small>{staff ? `${order.cooperative_name} · ` : ''}{order.application_reference}</small></span><span className="payment-status">{paymentStatus(order)}</span></button></li>)}</ul>}
      {pagination?.last_page > 1 && <nav className="payment-actions" aria-label="Payment request pages"><button type="button" className="dash-button dash-outline" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((value) => value - 1) }}>Previous</button><span>Page {page} of {pagination.last_page}</span><button type="button" className="dash-button dash-outline" disabled={page >= pagination.last_page || loading} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Next</button></nav>}
    </>}
  </div>
}
