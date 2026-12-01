import { useEffect, useState } from 'react'
import { api } from '../lib/auth'
import Icon from './PortalIcon.jsx'
import './ReportsGeneration.css'

const emptyFilters = { report_type: 'franchise', date_from: '', date_to: '', route_code: '', application_type: '' }
const timestamp = (value) => value ? new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' }).format(new Date(value)) : 'Not recorded'
const number = (value) => new Intl.NumberFormat('en-PH').format(value)
const reportTitles = { franchise: 'Approved franchise report', special_permit: 'Approved special permit report', inspection: 'Passed inspection report' }

export default function ReportsGeneration() {
  const [draft, setDraft] = useState({ ...emptyFilters })
  const [filters, setFilters] = useState({ ...emptyFilters })
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const filtersChanged = JSON.stringify(draft) !== JSON.stringify(filters)
  useEffect(() => {
    let active = true
    api(`/admin/reports/franchise?${new URLSearchParams({ ...filters, page })}`)
      .then((data) => { if (active) { setResult(data); setError('') } })
      .catch((failure) => { if (active) setError(failure.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [filters, page, revision])
  function generate(event) {
    event.preventDefault()
    setFilters({ ...draft }); setPage(1); setRevision((value) => value + 1); setLoading(true); setError(''); setMessage('')
  }
  function change(event) {
    if (event.target.name === 'report_type') {
      const next = { ...draft, report_type: event.target.value, route_code: '', application_type: '' }
      setDraft(next); setFilters(next); setPage(1); setLoading(true); setError('')
    } else { setDraft((current) => ({ ...current, [event.target.name]: event.target.value })) }
    setMessage('')
  }
  async function exportReport() {
    if (loading || exporting || filtersChanged || !result || error) return
    setExporting(true); setMessage('')
    try {
      const response = await fetch(`/api/admin/reports/franchise/export?${new URLSearchParams(filters)}`, { credentials: 'same-origin', headers: { Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(Object.values(data.errors || {}).flat()[0] || data.message || 'The report could not be exported. Please try again.')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = response.headers.get('Content-Disposition')?.match(/filename="?([^";]+)"?/)?.[1] || 'etraces-franchise-report.xlsx'
      document.body.appendChild(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('XLSX downloaded with all matching records and the operational-unit total.')
    } catch (failure) { setMessage(failure.message) } finally { setExporting(false) }
  }
  const rows = result?.rows
  const isInspection = filters.report_type === 'inspection'
  const dateLabel = isInspection ? 'Inspection Date' : filters.report_type === 'special_permit' ? 'Special Permit Application Date' : 'Franchise Application Date'
  return <section className="reports-generation" aria-label="Reports Generation">
    <div className="reports-intro"><div><h2>{reportTitles[filters.report_type]}</h2><p>{isInspection ? 'One unit per inspection booking marked Inspected — Passed.' : 'Units from approved applications only.'}</p></div><button type="button" className="dash-button dash-primary" disabled={loading || exporting || filtersChanged || !result || !!error} onClick={exportReport}><Icon name="document" />{exporting ? 'Exporting…' : 'Export XLSX'}</button></div>
    <form className="reports-filters" onSubmit={generate}>
      <label>Report category<select name="report_type" value={draft.report_type} disabled={exporting} onChange={change}><option value="franchise">Approved franchise applications</option><option value="special_permit">Approved special permits</option><option value="inspection">Passed inspections</option></select></label>
      <label>{isInspection ? 'Inspection date from' : 'Application date from'}<input type="date" name="date_from" value={draft.date_from} onChange={change} /></label>
      <label>{isInspection ? 'Inspection date to' : 'Application date to'}<input type="date" name="date_to" min={draft.date_from || undefined} value={draft.date_to} onChange={change} /></label>
      <label>Route<select name="route_code" value={draft.route_code} onChange={change}><option value="">All routes</option>{result?.routes.map((route) => <option key={route.code} value={route.code}>{route.code} — {route.name}</option>)}</select></label>
      {draft.report_type === 'franchise' && <label>Franchise application type<select name="application_type" value={draft.application_type} onChange={change}><option value="">All franchise applications</option><option value="new">New Franchise</option><option value="renewal">Renewal of Franchise</option><option value="dropping_substitution">Dropping and Substitution</option></select></label>}
      <label>Included records<input readOnly value={isInspection ? 'Inspected — Passed only' : 'Approved only'} /></label>
      <div className="reports-filter-actions"><button type="submit" className="dash-button dash-primary" disabled={loading || exporting}>{loading ? 'Generating…' : 'Generate report'}</button><button type="button" className="dash-button" disabled={loading || exporting} onClick={() => { setDraft({ ...emptyFilters }); setFilters({ ...emptyFilters }); setPage(1); setRevision((value) => value + 1); setLoading(true); setMessage('') }}>Reset filters</button></div>
    </form>
    <p className="reports-note">Only approved franchise / special permit applications and passed inspections qualify. Franchise includes New Franchise, Renewal, and Dropping and Substitution. Inspection dates are the scheduled inspection dates. Turnaround measures elapsed calendar time from submission to completion, including weekends and waiting time; unavailable completion timestamps show “Not recorded.” Categories are reported separately; counts are per record and do not represent unique active vehicles across applications or repeat inspections.</p>
    {filtersChanged && <p role="status" className="admin-feedback">Select Generate report to apply your changed filters before exporting.</p>}
    {error && <p role="alert" className="admin-feedback">{error} <button type="button" onClick={() => { setLoading(true); setRevision((value) => value + 1) }}>Retry</button></p>}
    {message && <p role="status" className="admin-feedback">{message}</p>}
    {result && !error && <div className="reports-totals" aria-label="Totals for all matching records">{[[isInspection ? 'Passed inspection bookings' : 'Approved applications', result.totals.applications], ['Cooperatives / Applicants', result.totals.cooperatives], [isInspection ? 'Passed units' : 'Approved application units', result.totals.operational_units]].map(([label, count]) => <div key={label}><span>{label}</span><strong>{number(count)}</strong></div>)}</div>}
    <div className="reports-table" aria-busy={loading}>{loading ? <p role="status">Generating report…</p> : !error && <><table className="admin-table"><thead><tr><th>{dateLabel}</th><th>Route code and name applied</th><th>Coop / Applicant</th><th className="reports-number">Number of Operational Units</th><th>Submitted at · Philippine time</th><th>Completed at · Philippine time</th><th>Turnaround time</th><th className="reports-number">Turnaround (hours)</th></tr></thead><tbody>{rows?.data.map((row) => <tr key={row.id}><td>{row.application_date}</td><td>{row.route}</td><td>{row.applicant}</td><td className="reports-number">{number(row.operational_units)}</td><td>{timestamp(row.submitted_at)}</td><td>{timestamp(row.completed_at)}</td><td>{row.turnaround}</td><td className="reports-number">{row.turnaround_hours === null ? 'Not recorded' : number(row.turnaround_hours)}</td></tr>)}</tbody>{rows?.data.length > 0 && <tfoot><tr><th colSpan={3}>Total across all matching records</th><td className="reports-number">{number(result.totals.operational_units)}</td><td colSpan={4} /></tr></tfoot>}</table>{!rows?.data.length && <p className="reports-empty">No approved applications or passed inspections match these filters.</p>}</>}</div>
    {rows && !error && <div className="reports-pagination"><span>{number(rows.total)} matching records · Page {rows.current_page} of {rows.last_page}. XLSX includes all matching rows.</span><button type="button" className="dash-button" disabled={loading || exporting || filtersChanged || page <= 1} onClick={() => { setPage(page - 1); setLoading(true) }}>Previous</button><button type="button" className="dash-button" disabled={loading || exporting || filtersChanged || page >= rows.last_page} onClick={() => { setPage(page + 1); setLoading(true) }}>Next</button></div>}
  </section>
}
