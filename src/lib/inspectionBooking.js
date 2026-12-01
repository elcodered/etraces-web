export const bookingDate = (value) => new Intl.DateTimeFormat('en-PH', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
export const bookingTime = (value) => { const [hour, minute] = value.split(':').map(Number); return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}` }
export const bookingReference = (booking) => booking.confirmation_code || `INSP-${booking.reference.slice(0, 8).toUpperCase()}`
export const bookingStatus = (status) => ({ requested: 'Awaiting confirmation', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', forfeited: 'Forfeit of Appointment Booking', inspected: 'Approved for Inspection' })[status] || status


export const inspectionRemark = (booking) => booking.inspection_result ? (booking.inspection_result === 'pass' ? 'Inspected — Passed' : 'Inspected — For Reinspection') : bookingStatus(booking.status)
