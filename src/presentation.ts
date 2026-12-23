import { SCENARIOS, type Result, type Scenario } from './model.ts'

export type ScenarioResult = Result & { scenario: Scenario; final: number }

export const COLORS: Record<Scenario, string> = { rent: '#fbbf24', own: '#818cf8', ownWithUnit: '#34d399' }
export const SCENARIO_KEYS = Object.keys(SCENARIOS) as Scenario[]

export const whole = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 })
export const compact = new Intl.NumberFormat('nb-NO', { notation: 'compact', maximumFractionDigits: 1 })
export const kr = (value: number) => `${whole.format(value)} kr`
