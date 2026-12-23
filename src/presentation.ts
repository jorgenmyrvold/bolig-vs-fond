import type { Result, Scenario } from './model.ts'

export type ScenarioResult = Result & {
  scenario: Scenario
  final: number
  /** Nedre og øvre grense i usikkerhetsintervallet ved slutten av perioden */
  low: number
  high: number
  /** Andel simuleringer hvor alternativet ender høyest (0 til 1) */
  winShare: number
}

export const percent = new Intl.NumberFormat('nb-NO', { style: 'percent', maximumFractionDigits: 0 })
export const percentNumber = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 2 })

export const COLORS: Record<Scenario, string> = {
  rent: '#fbbf24',
  own: '#818cf8',
  ownWithUnit: '#34d399',
  stay: '#fbbf24',
  moveOwn: '#818cf8',
  moveWithUnit: '#34d399',
}

export const whole = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 })
export const compact = new Intl.NumberFormat('nb-NO', { notation: 'compact', maximumFractionDigits: 1 })
export const kr = (value: number) => `${whole.format(value)} kr`
