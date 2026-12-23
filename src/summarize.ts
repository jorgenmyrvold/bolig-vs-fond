import { FIELDS, normalize } from './fields.ts'
import { DEFAULTS, MODES, SCENARIOS, simulate } from './model.ts'
import { compact, percentNumber } from './presentation.ts'
import { fromQuery } from './share.ts'

/** Én linje som skiller lagrede scenarioer fra hverandre, med det som kommer best ut. */
export const summarize = (query: string) => {
  const { values, hidden, mode } = fromQuery(query)
  const input = { ...DEFAULTS }
  for (const field of FIELDS) input[field.key] = normalize(field, values[field.key] ?? '') ?? DEFAULTS[field.key]

  const [best] = MODES[mode].scenarios
    .filter((s) => !hidden.includes(s))
    .map((s) => ({ name: SCENARIOS[s], final: simulate(input, s).netWorth[input.years] }))
    .sort((a, b) => b.final - a.final)

  return [
    MODES[mode].label,
    `${input.years} år`,
    `rente ${percentNumber.format(input.loanRate)} %`,
    best && `best: ${best.name} (${compact.format(best.final)})`,
  ]
    .filter(Boolean)
    .join(' · ')
}
