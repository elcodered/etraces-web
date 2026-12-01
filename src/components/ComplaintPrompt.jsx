import { useState } from 'react'
import Icon from './PortalIcon.jsx'
import './ComplaintPrompt.css'

export default function ComplaintPrompt() {
  const [showMessage, setShowMessage] = useState(true)
  return <aside className="complaint-prompt" aria-label="e-Sumbong assistance">
    {showMessage && <div className="complaint-prompt-message">
      <button className="complaint-prompt-dismiss" type="button" aria-label="Dismiss e-Sumbong message" onClick={() => setShowMessage(false)}><Icon name="close" /></button>
      <span className="complaint-prompt-eyebrow">NARITO KAMI PARA MAKINIG</span>
      <strong>May reklamo o sumbong?</strong>
      <p>Ipaabot sa amin. Walang account na kailangan.</p>
      <a className="complaint-prompt-action" href="/e-sumbong">Mag-e-Sumbong <Icon name="arrow" /></a>
    </div>}
    <a className="complaint-prompt-mascot" href="/e-sumbong" aria-label="File or track a complaint in e-Sumbong">
      <svg className="complaint-prompt-character" viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <path d="m61 8 1.8 4.7 4.7 1.8-4.7 1.8L61 21l-1.8-4.7-4.7-1.8 4.7-1.8L61 8Z" fill="#FFE099" />
        <path d="M17 37c0-11.6 9.8-20 23-20s23 8.4 23 20-9.8 20-23 20h-7l-12 7 2.3-13.3A18.6 18.6 0 0 1 17 37Z" fill="#F5FAFF" />
        <path d="M29 35c0-2 1.2-3.5 2.7-3.5s2.7 1.5 2.7 3.5m11.2 0c0-2 1.2-3.5 2.7-3.5S51 33 51 35" stroke="#2167AC" strokeWidth="3.2" strokeLinecap="round" />
        <ellipse cx="27" cy="41" rx="4" ry="2.4" fill="#F7B9B5" />
        <ellipse cx="53" cy="41" rx="4" ry="2.4" fill="#F7B9B5" />
        <path d="M34 43c1.2 2.7 3.2 4 6 4s4.8-1.3 6-4" stroke="#2167AC" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="12" cy="20" r="3" fill="#BCE2FF" />
      </svg>
      <span>e-Sumbong</span>
    </a>
  </aside>
}
