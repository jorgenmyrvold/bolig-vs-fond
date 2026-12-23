export interface SavedScenario {
  name: string
  /** Samme format som i delingslenkene, og valideres på samme måte når det lastes inn */
  query: string
}

export const STORAGE_KEY = 'bolig-vs-fond:scenarios'

/** Innholdet i localStorage kan være skadet eller endret, så bare gyldige oppføringer tas med. */
export const parseSaved = (raw: string | null): SavedScenario[] => {
  try {
    const data: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(data)
      ? data.filter((s): s is SavedScenario => typeof s?.name === 'string' && typeof s?.query === 'string')
      : []
  } catch {
    return []
  }
}

/** Legger til scenarioet, eller erstatter det som har samme navn uten å flytte det i listen. */
export const upsert = (saved: SavedScenario[], scenario: SavedScenario) =>
  saved.some((s) => s.name === scenario.name)
    ? saved.map((s) => (s.name === scenario.name ? scenario : s))
    : [...saved, scenario]
