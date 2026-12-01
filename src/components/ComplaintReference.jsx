import { useState } from 'react'
import Icon from './PortalIcon.jsx'

export default function ComplaintReference({ reference }) {
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)
  async function copy() {
    setMessage('')
    try {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
        await navigator.clipboard.writeText(reference)
      } catch {
        const previousFocus = document.activeElement
        const input = document.createElement('textarea')
        input.value = reference
        input.readOnly = true
        input.style.cssText = 'position:fixed;left:-9999px;top:0;'
        document.body.appendChild(input)
        try {
          input.select()
          if (!document.execCommand('copy')) throw new Error('Copy failed')
        } finally { input.remove(); previousFocus?.focus({ preventScroll: true }) }
      }
      setCopied(true); setMessage('Copied!')
    } catch { setCopied(false); setMessage('Unable to copy. Select and copy the reference number manually.') }
  }
  return <div className="sumbong-reference-group"><div className="sumbong-reference sumbong-reference-copy"><strong>{reference}</strong><button type="button" onClick={copy} aria-label="Copy complaint reference number" title={copied ? 'Copied!' : 'Copy reference number'}><Icon name={copied ? 'check' : 'copy'} /></button></div><span className="sumbong-copy-status" role="status">{message}</span></div>
}
