import { simulate, type Inputs, type Market, type Scenario } from './model.ts'

export const PATHS = 1000
const MAX_YEARS = 40

/** Hvor mye et år henger sammen med året før (autokorrelasjon), estimert fra SSB 07230 og 07200. */
const HOUSE_PERSISTENCE = 0.3
const RATE_PERSISTENCE = 0.5

/** Deterministisk tilfeldighetsgenerator (mulberry32), slik at grafen ikke hopper mellom hver beregning. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Standard normalfordelt trekk (Box-Muller). */
const normal = (next: () => number) => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())

/**
 * Trekker mulige fremtider rundt brukerens forventninger. Årlig avkastning er lognormal, slik at medianveksten
 * over tid er lik forventningen. Boligpris og rente følger en AR(1)-prosess med oppgitt standardavvik.
 */
export const makeMarkets = (input: Inputs, paths = PATHS, seed = 1): Market[] => {
  const next = random(seed)
  const fundGrowth = Math.log1p((input.fundReturn - input.fundFee) / 100)
  const houseGrowth = Math.log1p(input.appreciation / 100)
  const innovation = (persistence: number) => Math.sqrt(1 - persistence ** 2)

  return Array.from({ length: paths }, () => {
    let house = 0
    let rate = 0
    const market: Market = { fund: [], home: [], loan: [] }
    // Trekker alltid like mange tall, så en kortere tidshorisont gir de samme første årene.
    for (let year = 0; year < MAX_YEARS; year++) {
      const [fundShock, houseShock, rateShock] = [normal(next), normal(next), normal(next)]
      house = year === 0 ? houseShock : HOUSE_PERSISTENCE * house + innovation(HOUSE_PERSISTENCE) * houseShock
      // Renten er kjent i dag, og usikkerheten bygger seg opp fra år to.
      rate = year === 0 ? 0 : RATE_PERSISTENCE * rate + innovation(RATE_PERSISTENCE) * rateShock
      market.fund.push(Math.expm1(fundGrowth + (input.fundVolatility / 100) * fundShock) * 100)
      market.home.push(Math.expm1(houseGrowth + (input.houseVolatility / 100) * house) * 100)
      market.loan.push(Math.max(0, input.loanRate + input.rateVolatility * rate))
    }
    return market
  })
}

/** Verdien som andelen `share` (0 til 1) av en sortert liste ligger under, med lineær interpolasjon. */
export const percentile = (sorted: number[], share: number) => {
  const position = (sorted.length - 1) * share
  const below = Math.floor(position)
  const above = Math.ceil(position)
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below)
}

export interface Uncertainty {
  /** [lav, høy] netto formue for år 0..years */
  bands: Partial<Record<Scenario, [number, number][]>>
  /** Netto formue til slutt i hver simulering, i samme rekkefølge for alle alternativer */
  finals: Partial<Record<Scenario, number[]>>
}

export const estimateUncertainty = (input: Inputs, scenarios: readonly Scenario[], paths = PATHS): Uncertainty => {
  const markets = makeMarkets(input, paths)
  const tail = (1 - input.confidence / 100) / 2
  const runs = scenarios.map((scenario) => markets.map((market) => simulate(input, scenario, market).netWorth))

  const bands = runs.map((series) =>
    Array.from({ length: input.years + 1 }, (_, year): [number, number] => {
      const sorted = series.map((netWorth) => netWorth[year]).sort((a, b) => a - b)
      return [percentile(sorted, tail), percentile(sorted, 1 - tail)]
    }),
  )
  const finals = runs.map((series) => series.map((netWorth) => netWorth[input.years]))

  return {
    bands: Object.fromEntries(scenarios.map((s, i) => [s, bands[i]])) as Uncertainty['bands'],
    finals: Object.fromEntries(scenarios.map((s, i) => [s, finals[i]])) as Uncertainty['finals'],
  }
}

/** Andelen av simuleringene hvor hvert av alternativene ender høyest. */
export const winShares = (finals: Uncertainty['finals'], scenarios: Scenario[]) => {
  const wins = new Map<Scenario, number>(scenarios.map((s) => [s, 0]))
  const paths = scenarios.length ? (finals[scenarios[0]]?.length ?? 0) : 0
  for (let i = 0; i < paths; i++) {
    const best = scenarios.reduce((a, b) => (finals[b]![i] > finals[a]![i] ? b : a))
    wins.set(best, wins.get(best)! + 1)
  }
  return new Map([...wins].map(([scenario, count]) => [scenario, paths ? count / paths : 0]))
}
