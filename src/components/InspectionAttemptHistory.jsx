import { bookingDate, bookingTime } from '../lib/inspectionBooking.js'

export default function InspectionAttemptHistory({ booking }) {
  if (!booking.reinspection_history?.length) return null
  return <details className="inspection-attempt-history"><summary>Previous inspection attempts ({booking.reinspection_history.length})</summary><p>All attempts use the same booking and unique code.</p><ol>{booking.reinspection_history.map((attempt, index) => <li key={index}><strong>Inspected — For Reinspection</strong><p>{bookingDate(attempt.requested_date)}{attempt.appointment_time && ` · ${bookingTime(attempt.appointment_time)} (Philippine time)`}</p>{attempt.review_notes && <p>CTTMD: {attempt.review_notes}</p>}<small>Rescheduled to {bookingDate(attempt.rescheduled_date)} · {bookingTime(attempt.rescheduled_time)}</small></li>)}</ol></details>
}
