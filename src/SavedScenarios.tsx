import { useState, type SubmitEvent } from 'react'
import { parseSaved, STORAGE_KEY, upsert, type SavedScenario } from './saved.ts'

// Lagring kan være blokkert i nettleseren, og da kaster selve oppslaget.
const read = () => {
  try {
    return parseSaved(localStorage.getItem(STORAGE_KEY))
  } catch {
    return []
  }
}

interface Props {
  currentQuery: () => string
  onLoad: (query: string) => void
}

export function SavedScenarios({ currentQuery, onLoad }: Props) {
  const [saved, setSaved] = useState(read)
  const [name, setName] = useState('')
  const [status, setStatus] = useState('')

  // Leser på nytt før hver endring, så en annen åpen fane ikke blir overskrevet.
  const write = (change: (current: SavedScenario[]) => SavedScenario[], message: string) => {
    const next = change(read())
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setSaved(next)
      setStatus(message)
    } catch {
      setStatus('Nettleseren tillot ikke lagring')
    }
  }

  const save = (event: SubmitEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    const verb = read().some((s) => s.name === trimmed) ? 'Oppdaterte' : 'Lagret'
    write((current) => upsert(current, { name: trimmed, query: currentQuery() }), `${verb} «${trimmed}»`)
    setName('')
  }

  const remove = (target: string) => {
    if (!window.confirm(`Slette «${target}»?`)) return
    write((current) => current.filter((s) => s.name !== target), `Slettet «${target}»`)
  }

  return (
    <details className="saved">
      <summary>Lagrede scenarioer ({saved.length})</summary>
      <form onSubmit={save}>
        <span className="control">
          <input
            aria-label="Navn på scenarioet"
            placeholder="Navn på scenarioet"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </span>
        <button type="submit" disabled={!name.trim()}>Lagre</button>
      </form>
      <ul>
        {saved.map((s) => (
          <li key={s.name}>
            <button type="button" onClick={() => onLoad(s.query)}>{s.name}</button>
            <button type="button" aria-label={`Slett ${s.name}`} onClick={() => remove(s.name)}>✕</button>
          </li>
        ))}
      </ul>
      <p role="status">{status}</p>
      <small>Lagres bare i denne nettleseren.</small>
    </details>
  )
}
