import { DEFAULTS, SCENARIOS, type Inputs, type Scenario } from './model.ts'

export const toQuery = (values: Record<keyof Inputs, string>, hidden: Scenario[]) => {
  const params = new URLSearchParams(values)
  if (hidden.length) params.set('hidden', hidden.join(','))
  return `?${params}`
}

/** Tar bare med kjente felter med gyldige tall, siden lenken kan være endret av hvem som helst. */
export const fromQuery = (query: string) => {
  const params = new URLSearchParams(query)
  const values: Partial<Record<keyof Inputs, string>> = {}
  for (const key of Object.keys(DEFAULTS) as (keyof Inputs)[]) {
    const value = params.get(key)
    if (value !== null && Number.isFinite(Number(value))) values[key] = value
  }
  const hidden = (params.get('hidden')?.split(',') ?? []).filter((s): s is Scenario => Object.hasOwn(SCENARIOS, s))
  return { values, hidden }
}
