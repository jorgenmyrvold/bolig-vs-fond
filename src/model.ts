/** Norske skattesatser. Formuesskatt er hentet fra skatteetaten.no for 2027. */
export const TAX = {
  /** Rentefradrag (skatt på alminnelig inntekt) */
  interestDeduction: 0.22,
  /** Effektiv skatt på aksjegevinst (22 % x oppjusteringsfaktor 1,72) */
  shareGain: 0.3784,
  /** Skjermingsrente, anslag. Fastsettes i januar året etter. */
  shield: 0.036,
  /** Formuesskatt: bunnfradrag per person */
  wealthThreshold: 1_990_000,
  wealthHighThreshold: 21_500_000,
  wealthRate: 0.01,
  wealthHighRate: 0.011,
  /** Andel av verdien som teller som formue */
  homeValuation: 0.25,
  expensiveHomeValuation: 0.7,
  expensiveHomeLimit: 14_000_000,
  shareValuation: 0.8,
} as const

export const SCENARIOS = {
  rent: 'Leie bolig',
  own: 'Eie uten utleiedel',
  ownWithUnit: 'Eie med utleiedel',
} as const

export type Scenario = keyof typeof SCENARIOS

/** Beløp i kroner, satser i prosent. Månedsbeløp er dagens verdi. */
export const DEFAULTS = {
  years: 20,
  persons: 2,
  inflation: 2.5,

  /** Fast beløp til bolig og fondssparing, likt for alle alternativer */
  monthlyBudget: 30_000,
  budgetGrowth: 0,

  cash: 500_000,
  holdings: 1_000_000,
  /** Innskutt beløp i fondet, som kan tas ut skattefritt */
  deposited: 700_000,
  fundReturn: 7,
  fundFee: 0.3,

  monthlyRent: 18_000,

  priceOwn: 5_000_000,
  priceWithUnit: 6_500_000,
  equity: 1_000_000,
  loanRate: 5.5,
  loanYears: 25,
  appreciation: 4,
  rentalIncome: 12_000,
  vacancy: 4,
  documentFee: 2.5,
  municipalAndInsurance: 2_500,
  maintenance: 1,
  saleCost: 2,

  /** Andelen av simuleringene som usikkerhetsfeltet dekker */
  confidence: 80,
  /** Standardavvik per år. Aksjer: Finans Norge. Boligpris og rente: SSB. */
  fundVolatility: 16,
  houseVolatility: 4,
  rateVolatility: 1.5,
}

export type Inputs = typeof DEFAULTS

/** Årlige markedsverdier i prosent, én per år */
export interface Market {
  fund: number[]
  home: number[]
  loan: number[]
}

export interface Result {
  /** Netto formue ved salg av alt ved utgangen av år 0..years, etter skatt og restgjeld */
  netWorth: number[]
  /** Gjennomsnittlig netto boligkostnad per måned første år (husleie, eller lån og drift minus leie og rentefradrag) */
  monthlyHousingCost: number
  /** Budsjett minus boligkostnad, gjennomsnitt per måned første år */
  monthlyToFund: number
  /** Fond etter gevinstskatt ved slutten av perioden */
  finalFund: number
  /** Boligverdi minus salgskostnader og restgjeld ved slutten av perioden */
  finalHome: number
  loan: number
  /** Slik betales egenkapital og dokumentavgift. fromGain er bruttouttaket, inkludert skatten. */
  purchase: { fromCash: number; fromDeposits: number; fromGain: number; tax: number }
  /** Fondet rett etter kjøpet, inkludert ubrukte penger fra konto */
  startFund: number
  /** Fondet går i minus: budsjettet dekker ikke boligkostnaden */
  underfunded: boolean
}

const monthlyRate = (annualPercent: number) => (1 + annualPercent / 100) ** (1 / 12) - 1

const annuity = (loan: number, rate: number, months: number) =>
  rate === 0 ? loan / months : (loan * rate) / (1 - (1 + rate) ** -months)

const wealthTax = (fund: number, homeValue: number, debt: number, persons: number) => {
  const homeTaxValue =
    Math.min(homeValue, TAX.expensiveHomeLimit) * TAX.homeValuation +
    Math.max(0, homeValue - TAX.expensiveHomeLimit) * TAX.expensiveHomeValuation
  // ponytail: all gjeld trekkes fullt fra. Reglene reduserer gjeld som tilordnes aksjer med 20 %.
  const wealth = fund * TAX.shareValuation + homeTaxValue - debt
  const low = TAX.wealthThreshold * persons
  const high = TAX.wealthHighThreshold * persons
  return (
    Math.max(0, Math.min(wealth, high) - low) * TAX.wealthRate +
    Math.max(0, wealth - high) * TAX.wealthHighRate
  )
}

export function simulate(input: Inputs, scenario: Scenario, market?: Market): Result {
  const owns = scenario !== 'rent'
  const price = scenario === 'own' ? input.priceOwn : scenario === 'ownWithUnit' ? input.priceWithUnit : 0
  const equity = Math.min(input.equity, price)
  const loan = price - equity
  // Kjøpet betales med konto først, så innskudd i fondet (skattefritt), til slutt gevinst.
  const upfront = equity + (price * input.documentFee) / 100
  const fromCash = Math.min(upfront, input.cash)
  const fromDeposits = Math.min(upfront - fromCash, input.deposited, input.holdings)
  // Bare gevinst som faktisk finnes kan tas ut og skattlegges. Resten er penger man mangler.
  const fromGain = Math.min(
    (upfront - fromCash - fromDeposits) / (1 - TAX.shareGain),
    Math.max(0, input.holdings - fromDeposits),
  )
  const purchase = { fromCash, fromDeposits, fromGain, tax: fromGain * TAX.shareGain }

  // ponytail: penger som blir igjen på konto settes rett i fondet. Egen sparekonto hvis bufferen skal holdes utenfor.
  const startFund = input.cash + input.holdings - upfront - purchase.tax

  let fund = startFund
  let basis = input.cash - fromCash + input.deposited - fromDeposits
  let shield = 0
  let debt = loan
  let homeValue = price
  let underfunded = fund < 0
  let firstYearCost = 0

  const fundAfterTax = () => fund - Math.max(0, fund - basis - shield) * TAX.shareGain
  const homeAfterSale = () => (owns ? homeValue * (1 - input.saleCost / 100) - debt : 0)
  const netWorth = () => fundAfterTax() + homeAfterSale()
  const series = [netWorth()]

  for (let year = 0; year < input.years; year++) {
    const priceIndex = (1 + input.inflation / 100) ** year
    const rent = input.monthlyRent * priceIndex
    const budget = input.monthlyBudget * (1 + input.budgetGrowth / 100) ** year
    // Uten `market` brukes de forventede verdiene hvert år.
    const loanMonthly = monthlyRate(market?.loan[year] ?? input.loanRate)
    const fundMonthly = monthlyRate(market ? market.fund[year] : input.fundReturn - input.fundFee)
    const homeMonthly = monthlyRate(market?.home[year] ?? input.appreciation)
    // Terminbeløpet følger renten: annuitet av restgjelden over resten av løpetiden.
    const payment = annuity(debt, loanMonthly, Math.max(1, (input.loanYears - year) * 12))

    for (let month = 0; month < 12; month++) {
      let housingCost = rent
      if (owns) {
        const interest = debt * loanMonthly
        const paid = Math.min(payment, debt + interest)
        debt -= paid - interest
        const running =
          input.municipalAndInsurance * priceIndex + (homeValue * input.maintenance) / 100 / 12
        const rentalIncome =
          scenario === 'ownWithUnit'
            ? input.rentalIncome * priceIndex * (1 - input.vacancy / 100)
            : 0
        housingCost = paid - interest * TAX.interestDeduction + running - rentalIncome
        homeValue *= 1 + homeMonthly
      }
      if (year === 0) firstYearCost += housingCost

      const deposit = budget - housingCost
      // Går fondet i minus, er det gjeld som koster lånerenten, ikke aksjeavkastningen.
      fund = fund * (1 + (fund < 0 ? loanMonthly : fundMonthly)) + deposit
      // Uttak fra aksjesparekonto tar innskudd først, skattefritt.
      basis = Math.max(0, basis + deposit)
      underfunded ||= fund < 0
    }

    fund -= wealthTax(fund, homeValue, debt, input.persons)
    // ponytail: skjerming beregnes av saldo innskudd ved årsslutt, ikke laveste innskudd i året.
    shield += (basis + shield) * TAX.shield
    series.push(netWorth())
  }

  return {
    netWorth: series,
    monthlyHousingCost: firstYearCost / 12,
    monthlyToFund: input.monthlyBudget - firstYearCost / 12,
    finalFund: fundAfterTax(),
    finalHome: homeAfterSale(),
    loan,
    purchase,
    startFund,
    underfunded,
  }
}
