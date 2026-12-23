import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { Dialog } from './Dialog.tsx'
import { Icon } from './Icon.tsx'
import { parseSaved, STORAGE_KEY, upsert, type SavedScenario } from './saved.ts'
import { summarize } from './summarize.ts'

// Lagring kan være blokkert i nettleseren, og da kaster selve oppslaget.
const read = () => {
  try {
    return parseSaved(localStorage.getItem(STORAGE_KEY))
  } catch {
    return []
  }
}

const absoluteUrl = (query: string) => `${window.location.origin}${window.location.pathname}#${query}`

/** Viser en melding i noen sekunder. */
const useStatus = () => {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 3000)
    return () => clearTimeout(timer)
  }, [status])
  return [status, setStatus] as const
}

interface Props {
  currentQuery: () => string
  onLoad: (query: string) => void
}

export function ScenarioActions({ currentQuery, onLoad }: Props) {
  const openDialog = useRef<HTMLDialogElement>(null)
  const saveDialog = useRef<HTMLDialogElement>(null)
  const [saved, setSaved] = useState<SavedScenario[]>([])
  const [name, setName] = useState('')
  const [status, setStatus] = useStatus()
  const [listStatus, setListStatus] = useStatus()

  const trimmed = name.trim()
  const exists = saved.some((s) => s.name === trimmed)

  // Leser på nytt før hver endring, så en annen åpen fane ikke blir overskrevet.
  const write = (change: (current: SavedScenario[]) => SavedScenario[]) => {
    const next = change(read())
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setSaved(next)
      return true
    } catch {
      return false
    }
  }

  const show = (dialog: HTMLDialogElement | null) => {
    setSaved(read())
    setName('')
    dialog?.showModal()
  }

  const save = (event: SubmitEvent) => {
    event.preventDefault()
    if (!trimmed) return
    const ok = write((current) => upsert(current, { name: trimmed, query: currentQuery() }))
    setStatus(ok ? `${exists ? 'Oppdaterte' : 'Lagret'} «${trimmed}»` : 'Nettleseren tillot ikke lagring')
    saveDialog.current?.close()
  }

  const load = (query: string) => {
    onLoad(query)
    openDialog.current?.close()
  }

  const copy = async (url: string, report: (message: string) => void) => {
    try {
      await navigator.clipboard.writeText(url)
      report('Lenken er kopiert')
    } catch {
      window.prompt('Kopier lenken', url)
    }
  }

  const share = () => {
    const query = currentQuery()
    window.history.replaceState(null, '', absoluteUrl(query))
    return copy(window.location.href, setStatus)
  }

  const remove = (target: string) => {
    if (!window.confirm(`Slette «${target}»?`)) return
    const ok = write((current) => current.filter((s) => s.name !== target))
    setListStatus(ok ? `Slettet «${target}»` : 'Nettleseren tillot ikke sletting')
  }

  return (
    <div className="actions">
      <span role="status">{status}</span>
      <button type="button" onClick={() => show(openDialog.current)}>
        <Icon name="open" />
        Åpne
      </button>
      <button type="button" onClick={() => show(saveDialog.current)}>
        <Icon name="save" />
        Lagre
      </button>
      <button type="button" onClick={share}>
        <Icon name="share" />
        Del scenario
      </button>

      <Dialog ref={saveDialog} title="Lagre scenario">
        <form onSubmit={save}>
          <span className="control">
            <input
              aria-label="Navn på scenarioet"
              placeholder="Navn på scenarioet"
              maxLength={60}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </span>
          <button type="submit" disabled={!trimmed}>{exists ? 'Overskriv' : 'Lagre'}</button>
        </form>
        {exists && <p>Et scenario med dette navnet finnes allerede.</p>}
        <p>Lagres bare i denne nettleseren.</p>
      </Dialog>

      <Dialog ref={openDialog} title="Lagrede scenarioer">
        {saved.length === 0 && <p>Du har ingen lagrede scenarioer ennå.</p>}
        <ul>
          {saved.map((s) => (
            <li key={s.name}>
              <button type="button" className="scenario" onClick={() => load(s.query)}>
                <strong>{s.name}</strong>
                <small>{summarize(s.query)}</small>
              </button>
              <button type="button" aria-label={`Del ${s.name}`} title="Kopier lenke" onClick={() => copy(absoluteUrl(s.query), setListStatus)}>
                <Icon name="share" />
              </button>
              <button type="button" aria-label={`Slett ${s.name}`} title="Slett" onClick={() => remove(s.name)}>
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
        <p role="status">{listStatus}</p>
      </Dialog>
    </div>
  )
}
