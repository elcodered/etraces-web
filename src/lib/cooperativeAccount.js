export const accountFields = [
  ['name', 'Authorized representative / liaison'],
  ['cooperative_name', 'Cooperative name'],
  ['registration_number', 'Registration / accreditation number'],
  ['email', 'Official email'],
  ['contact_number', 'Contact number'],
]
export const accountDocuments = [
  ['board_resolution', 'Cooperative board resolution'],
  ['representative_id', 'Representative’s valid ID'],
  ['cooperative_document', 'Cooperative registration / accreditation'],
]
export const accountFieldLabel = (field) => field === 'profile_photo' ? 'Profile picture' : accountFields.find(([key]) => key === field)?.[1] || field
export const accountDocumentLabel = (field) => field === 'profile_photo' ? 'Cooperative profile picture' : accountDocuments.find(([key]) => key === field)?.[1] || field
export const accountChangeStatus = (status) => ({ pending: 'Awaiting administrator approval', approved: 'Changes approved', rejected: 'Changes rejected' })[status] || status
export const accountDate = (value) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
