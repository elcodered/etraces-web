import { useEffect, useState } from 'react'
import ComplaintPrompt from '../components/ComplaintPrompt.jsx'
import Icon from '../components/PortalIcon.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import GuestRouteExplorer from '../components/GuestRouteExplorer.jsx'
import GuestRoadClosure from '../components/GuestRoadClosure.jsx'
import seal from '../assets/images/Butuan_logo.png'
import { franchiseRequirements, renewalRequirements } from '../data/applicationRequirements.js'
import './GuestGuide.css'

const services = [
  {
    id: 'franchise', icon: 'document', category: 'OPERATING AUTHORITY', title: 'Tricycle-for-Hire Franchise', caption: 'FRANCHISE APPLICATION',
    description: 'Learn about applying for a new franchise, renewing an existing franchise, or requesting dropping and substitution of units.',
    detail: 'The application brings your route, operational units, and supporting documents together for CTTMD review. Your cooperative can follow its progress and respond to document corrections through the client portal.',
    points: ['Select an approved TRP route and review its authorized units.', 'Prepare unit records and the corresponding OR/CR documents.', 'Upload the requirements for your application type.', 'Submit through an approved cooperative account and track review updates.'],
    requirements: [['operationalList', 'List of operational units'], ['orcr', 'OR/CR for each unit'], ...franchiseRequirements, ['undertaking', 'NAU undertaking, when applying below the route’s authorized allocation']],
  },
  {
    id: 'special-permit', icon: 'permit', category: 'SPECIFIC OPERATIONS', title: 'Special Permit Applications', caption: 'SPECIAL PERMIT',
    description: 'Explore the application for route modification, fleet augmentation, both, or another stated reason for your cooperative’s operations.',
    detail: 'Special permits use their own route list and authorized-unit allocations. The application has three steps: route application, operational units, and review.',
    points: ['Choose an active permit route from the Red, Green, Yellow, or Blue Zones.', 'State the reason and upload a Letter of Intent or Application Letter.', 'Attach OR/CR and insurance for each unit, plus one Certificate of Roadworthiness covering all units.', 'Review the application and submit it for administrator assessment.'],
    requirements: [['applicationLetter', 'Letter of Intent or Application Letter'], ['operationalList', 'List of operational units'], ['orcr', 'OR/CR for each unit'], ['insurance', 'Insurance for each unit'], ['vehicleInspection', 'One Certificate of Roadworthiness covering all units']],
  },
  {
    id: 'inspection', icon: 'inspection', category: 'INSPECTION APPOINTMENTS', title: 'Booking Tricycle Inspection', caption: 'BOOK AN INSPECTION',
    description: 'Arrange an appointment for your tricycle or pedicab inspection and keep track of your booking through the client portal.',
    detail: 'Select Franchise, Special Permit, MTOP New, MTOP Renewal, or Pedicab as your inspection purpose. The booking form shows the applicable documents and route choices, then lets you request an available appointment date and time.',
    points: ['Choose your inspection purpose and upload the applicable requirements.', 'Select your operating route and enter requesting-party, owner, driver, and unit details.', 'Choose an available appointment date and time and provide privacy consent.', 'Review your booking and confirm it, then follow updates in My activity and monitor your email.'],
  },
  {
    id: 'complaints', icon: 'message', category: 'YOUR VOICE MATTERS', title: 'Transportation Concerns & E-Sumbong', caption: 'CONCERNS & ASSISTANCE',
    description: 'Find out where to raise concerns about tricycle operations and the information to prepare when contacting CTTMD.',
    detail: 'File a transportation concern through e-Sumbong. No account is required. Provide your details, describe the incident and attach supporting evidence. Save your reference number to track the processing stage and complaint details on your reference tracking page.',
    points: ['Describe the concern and the location, date, and time.', 'Include the route, plate, or unit number when available.', 'Keep relevant photos or supporting information ready for the receiving office.'],
  },
]

const gettingStarted = [
  ['Explore the services', 'Read the guides and prepare the documents relevant to your cooperative.'],
  ['Create your account', 'Register your cooperative and provide its account verification documents.'],
  ['Complete account review', 'An administrator reviews your registration before application access is enabled.'],
  ['Apply and track progress', 'Sign in to submit applications, follow their status, and respond to correction notices.'],
]

const questions = [
  ['Do I need an account to explore?', 'No. This guest guide is open to everyone. You can browse services and document checklists without signing in.'],
  ['Can I submit an application as a guest?', 'Applications require an approved cooperative account. Create an account or sign in when you are ready to apply.'],
  ['What is different about Special Permit routes?', 'Special Permits have a separate route catalog and authorized-unit counts. Routes marked dissolved are shown for reference and cannot be selected for a new permit application.'],
  ['How can I track an application?', 'Sign in and open My activity in the client portal. Your application details show review status, administrator notes, and any documents requiring a response.'],
  ['Where do I confirm fees, schedules, or processing arrangements?', 'Contact CTTMD through its listed channels to confirm the current requirements, fees, schedules, and processing arrangements for your request.'],
]

export default function GuestGuide({ view = 'information' }) {
  const [activeView, setActiveView] = useState(view)
  const isRoutePlan = activeView === 'trp'
  const isRoadClosure = activeView === 'road-closure'
  useEffect(() => { document.title = isRoadClosure ? 'Road Closure | TRACES' : isRoutePlan ? 'Transport Route Plan | TRACES' : 'Guest Guide | TRACES' }, [isRoutePlan, isRoadClosure])

  function switchView(next) {
    setActiveView(next)
    window.history.replaceState(null, '', next === 'trp' ? '/guest/trp' : next === 'road-closure' ? '/guest/road-closure' : '/guest')
  }

  function showInformation(event, section) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setActiveView('information')
    window.history.replaceState(null, '', `/guest#${section}`)
    requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }))
  }

  return <div className="guest-guide">
    <a className="guest-skip" href="#guest-main">Skip to service guide</a>
    <div className="guest-ribbon">TRACES Public Guide <span>·</span> Discover services for your next journey</div>
    <header className="guest-header">
      <div className="guest-header-inner">
        <a href="/guest" className="guest-brand" aria-label="TRACES guest guide home"><span className="guest-seal"><img src={seal} alt="City Government of Butuan seal" /></span><span><strong>TRACES <i>/</i> <small>PUBLIC GUIDE</small></strong><span>City Government of Butuan</span></span></a>
        <nav className="guest-nav" aria-label="Guest navigation"><a href="/guest#services" onClick={(event) => showInformation(event, 'services')}>Our services</a><a href="/guest#getting-started" onClick={(event) => showInformation(event, 'getting-started')}>How to apply</a><a href="/guest#questions" onClick={(event) => showInformation(event, 'questions')}>FAQs</a></nav>
        <div className="guest-header-actions"><span className="guest-badge"><Icon name="user" /> Guest</span><details className="guest-appearance"><summary aria-label="Appearance settings"><Icon name="sun" /></summary><ThemeToggle /></details><a href="/login" className="guest-signin">Sign in <Icon name="arrow" /></a></div>
      </div>
    </header>

    <main id="guest-main" className="guest-main">
      <div className="guest-mode-switch" data-view={activeView} role="group" aria-label="Choose a public service">
        {[
          ['information', 'document', 'Public Information', 'Services & application guides', 'guest-information-panel'],
          ['trp', 'permit', 'Transport Route Plan', 'Explore routes & zones', 'guest-route-panel'],
          ['road-closure', 'road', 'Road Closure', 'Request an order of payment', 'guest-road-closure-panel'],
        ].map(([id, icon, title, caption, panel]) => <button key={id} type="button" aria-pressed={activeView === id} aria-controls={panel} onClick={() => switchView(id)}><Icon name={icon} /><span><strong>{title}</strong><small>{caption}</small></span></button>)}
      </div>
      <div id="guest-information-panel" className="guest-view-panel" hidden={activeView !== 'information'}>
      <section className="guest-hero" aria-labelledby="guest-title">
        <span className="guest-eyebrow">YOUR GUIDE TO PUBLIC TRANSPORT SERVICES</span>
        <h1 id="guest-title">Understanding E-TRACES<br />and CTTMD services</h1>
        <p>Get to know the services for tricycle-for-hire operations in Butuan City. Explore application types, prepare your documents, and find the right place to start.</p>
        <div className="guest-hero-actions"><a className="guest-button guest-primary" href="#services">Explore the services <Icon name="arrow" /></a><a className="guest-button guest-outline" href="/signup">Create a cooperative account</a></div>
        <div className="guest-hero-note"><Icon name="check" /><span>You’re browsing as a guest. No account is needed to explore this guide.</span></div>
      </section>

      <nav className="guest-service-nav" id="services" aria-label="Explore services">{services.map((service) => <a key={service.id} href={`#${service.id}`}><Icon name={service.icon} /><span>{service.id === 'franchise' ? 'Franchise' : service.id === 'special-permit' ? 'Special Permit' : service.id === 'inspection' ? 'Inspection' : 'Concerns & complaints'}</span><Icon name="arrow" /></a>)}</nav>

      <div className="guest-services">{services.map((service, index) => <section className="guest-service" id={service.id} key={service.id} aria-labelledby={`${service.id}-title`}>
        <div className="guest-service-copy">
          <span className="guest-eyebrow">{String(index + 1).padStart(2, '0')} · {service.category}</span>
          <h2 id={`${service.id}-title`}>{service.title}</h2>
          <p>{service.description}</p><p>{service.detail}</p>
          <ul>{service.points.map((point) => <li key={point}>{point}</li>)}</ul>
          {service.requirements && <details className="guest-checklist"><summary>Explore the document checklist <Icon name="chevron" /></summary><ul>{service.requirements.map(([key, label, hint]) => <li key={key}><Icon name="check" /><span>{label}{hint && <small>{hint}</small>}</span></li>)}</ul>{service.id === 'franchise' && <div className="guest-renewal"><strong>Renewing a franchise?</strong><p>Prepare these additional documents:</p><ul>{renewalRequirements.map(([key, label]) => <li key={key}><Icon name="check" /><span>{label}</span></li>)}</ul></div>}</details>}
          <a className="guest-text-link" href={service.id === 'complaints' ? '/e-sumbong' : service.id === 'inspection' ? '/login?next=/inspections/book' : service.requirements ? '/signup' : '#contact'}>{service.id === 'inspection' ? 'Log in to book an inspection' : service.requirements ? 'Create an account to apply' : 'File or track an e-Sumbong complaint'} <Icon name="arrow" /></a>
        </div>
        <figure className={`guest-visual guest-visual-${service.id}`}>
          <div className="guest-paper" aria-hidden="true"><span className="guest-paper-top">CITY OF BUTUAN <span>TRACES</span></span><div className="guest-paper-icon"><Icon name={service.icon} /></div><span className="guest-paper-line" /><span className="guest-paper-line" /><span className="guest-paper-line guest-paper-short" /><span className="guest-paper-seal"><Icon name="check" /></span></div>
          {service.id === 'special-permit' && <div className="guest-zone-dots" aria-hidden="true"><span>R</span><span>G</span><span>Y</span><span>B</span></div>}
          <figcaption>{service.caption}<span>{service.id === 'complaints' ? 'A clearer way to connect.' : 'Know the process. Prepare with confidence.'}</span></figcaption>
        </figure>
      </section>)}</div>

      <section id="getting-started" className="guest-getting-started" aria-labelledby="getting-started-title"><div className="guest-section-heading"><span className="guest-eyebrow">YOUR NEXT STEPS</span><h2 id="getting-started-title">From exploring to applying.</h2><p>A simple guide to getting started with the client portal.</p></div><ol>{gettingStarted.map(([title, description], index) => <li key={title}><span>{String(index + 1).padStart(2, '0')}</span><h3>{title}</h3><p>{description}</p></li>)}</ol><a className="guest-button guest-primary" href="/signup">Create your account <Icon name="arrow" /></a></section>

      <section id="questions" className="guest-questions" aria-labelledby="guest-questions-title"><div className="guest-section-heading"><span className="guest-eyebrow">A LITTLE HELP BEFORE YOU BEGIN</span><h2 id="guest-questions-title">Frequently asked questions</h2></div><div>{questions.map(([question, answer]) => <details key={question}><summary>{question}<Icon name="chevron" /></summary><p>{answer}</p></details>)}</div></section>

      <section id="contact" className="guest-contact" aria-labelledby="guest-contact-title"><div><span className="guest-eyebrow">WE’RE HERE TO HELP</span><h2 id="guest-contact-title">Let’s point you in the right direction.</h2><p>Confirm specific requirements, forms, fees, schedules, and processing arrangements with CTTMD through its official channels.</p><address>City Transportation and Traffic Management Department<br />City Hall Building, J.P. Rosales Avenue<br />Doongan, Butuan City</address></div><div className="guest-contact-links"><a href="mailto:cttmd@butuan.gov.ph"><Icon name="mail" /><span><small>Email CTTMD</small>cttmd@butuan.gov.ph</span><Icon name="arrow" /></a><a href="https://www.facebook.com/ButuanCTTMD" target="_blank" rel="noreferrer"><Icon name="message" /><span><small>Official Facebook page</small>CTTMD Butuan</span><Icon name="arrow" /></a></div></section>
      </div>
      <div id="guest-route-panel" className="guest-view-panel" hidden={!isRoutePlan}><GuestRouteExplorer onPublicNavigate={showInformation} /></div>
      <div id="guest-road-closure-panel" className="guest-view-panel" hidden={!isRoadClosure}><GuestRoadClosure /></div>
    </main>
    <footer className="guest-footer"><span><strong>TRACES</strong> · Connecting services. Moving forward.</span><span>City Government of Butuan · CTTMD</span><a href="/login">Back to sign-in <Icon name="arrow" /></a></footer>
    {activeView === 'information' && <ComplaintPrompt />}
  </div>
}
