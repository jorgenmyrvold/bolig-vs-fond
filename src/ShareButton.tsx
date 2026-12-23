import { useEffect, useState } from 'react'

export function ShareButton({ url }: { url: () => string }) {
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 3000)
    return () => clearTimeout(timer)
  }, [status])

  const share = async () => {
    window.history.replaceState(null, '', url())
    try {
      await navigator.clipboard.writeText(window.location.href)
      setStatus('Lenken er kopiert')
    } catch {
      setStatus('Kopier lenken fra adressefeltet')
    }
  }

  return (
    <div className="share">
      <span role="status">{status}</span>
      <button type="button" onClick={share}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" />
        </svg>
        Del scenario
      </button>
    </div>
  )
}
