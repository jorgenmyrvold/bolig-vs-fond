import { FIELDS, normalize } from './fields.ts'
import { SCENARIOS, type Inputs, type Scenario } from './model.ts'

export const toQuery = (values: Record<keyof Inputs, string>, hidden: Scenario[]) => {
  const params = new URLSearchParams(values)
  if (hidden.length) params.set('hidden', hidden.join(','))
  return params.toString()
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
  return { values, hidden }
}
