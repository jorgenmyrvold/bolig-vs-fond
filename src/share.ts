import { FIELDS, normalize } from './fields.ts'
import { DEFAULTS, MODES, SCENARIOS, type Inputs, type Mode, type Scenario } from './model.ts'

export const toQuery = (values: Record<keyof Inputs, string>, hidden: Scenario[], mode: Mode = 'first') => {
  const params = new URLSearchParams(values)
  if (hidden.length) params.set('hidden', hidden.join(','))
  if (mode !== 'first') params.set('mode', mode)
  return params.toString()
}

/** Lik tekst for like scenarioer, også når den ene er lagret før et felt ble lagt til. */
export const canonical = (query: string) => {
  const { values, hidden, mode } = fromQuery(query)
  const defaults = Object.fromEntries(FIELDS.map((f) => [f.key, String(DEFAULTS[f.key])]))
  return toQuery({ ...defaults, ...values } as Record<keyof Inputs, string>, [...hidden].sort(), mode)
}

/** Tar bare med kjente felter med gyldige tall, siden lenken kan være endret av hvem som helst. */
export const fromQuery = (query: string) => {
  const params = new URLSearchParams(query)
  const values: Partial<Record<keyof Inputs, string>> = {}
  for (const field of FIELDS) {
    const value = normalize(field, params.get(field.key) ?? '')
    if (value !== undefined) values[field.key] = String(value)
  }
  const hidden = (params.get('hidden')?.split(',') ?? []).filter((s): s is Scenario => Object.hasOwn(SCENARIOS, s))
  const requested = params.get('mode') ?? ''
  const mode: Mode = Object.hasOwn(MODES, requested) ? (requested as Mode) : 'first'
  return { values, hidden, mode }
}
