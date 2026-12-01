export const privacyNotice = 'CTTMD-PACD collects and processes your personal information to address, monitor and resolve your concern, including referral to concerned agencies when necessary. Your information shall be accessed only by authorized personnel and protected in accordance with the Data Privacy Act of 2012 (RA 10173) and applicable regulations. A copy of your ID is collected for identity verification by authorized personnel and is not displayed in public reference tracking.'
export const consentNotice = 'I acknowledge that I have read and understood this notice and authorize the processing of my personal information for the stated purposes, where consent is the applicable lawful basis.'
export const identityStatuses = { not_provided: 'ID not provided', pending: 'Awaiting ID verification', verified: 'ID verified', rejected: 'ID needs clarification' }
export const complaintStatuses = { pending: 'Awaiting review', evaluating: 'Evaluating complaint', investigating: 'Under investigation', report_preparation: 'Preparation of report', done: 'Resolved' }
export const complaintGroups = [
  { title: 'Personal information', fields: [['first_name', 'First name'], ['middle_name', 'Middle name'], ['last_name', 'Last name'], ['address', 'Address'], ['date_of_birth', 'Date of birth'], ['sex', 'Sex'], ['contact_number', 'Contact no.'], ['email', 'Email']] },
  { title: 'Details of the complaint', fields: [['respondent_details', 'Respondent details'], ['incident_date', 'Date of incident'], ['incident_time', 'Time / approximate time'], ['incident_location', 'Location of incident']] },
  { title: 'Description of complaint / narrative', fields: [['narrative', 'Narrative']] },
  { title: 'Relief prayed', fields: [['relief_prayed', 'Requested action or resolution']] },
]

export const complaintTrackingUrl = (reference) => `/e-sumbong/track#${encodeURIComponent(reference.trim().toUpperCase())}`
