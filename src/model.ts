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
  stay: 'Bli boende',
  moveOwn: 'Bytte til uten utleiedel',
  moveWithUnit: 'Bytte til med utleiedel',
} as const

export type Scenario = keyof typeof SCENARIOS

export const MODES = {
  first: { label: 'Første bolig', scenarios: ['rent', 'own', 'ownWithUnit'] },
  owner: { label: 'Eier allerede', scenarios: ['stay', 'moveOwn', 'moveWithUnit'] },
} as const satisfies Record<string, { label: string; scenarios: readonly Scenario[] }>

export type Mode = keyof typeof MODES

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

  /** Kun for dem som allerede eier */
  currentValue: 5_000_000,
  currentDebt: 3_500_000,
  currentYearsLeft: 22,
  currentRentalIncome: 0,
  /** Antall år til neste kjøp */
  moveYear: 5,
  nextPrice: 6_000_000,
  nextPriceWithUnit: 7_500_000,
  /** Beløp fra konto og fond i tillegg til det salget gir */
  extraEquity: 0,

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
  /** Gjennomsnittlig netto boligkostnad per måned (husleie, eller lån og drift minus leie og rentefradrag). Første år, eller året etter byttet for eiere. */
  monthlyHousingCost: number
  /** Budsjett minus boligkostnad, gjennomsnitt per måned samme år */
  monthlyToFund: number
  /** Fond etter gevinstskatt ved slutten av perioden */
  finalFund: number
  /** Boligverdi minus salgskostnader og restgjeld ved slutten av perioden */
  finalHome: number
  /** Kjøpesum og lån ved kjøpet, 0 hvis det ikke kjøpes noe */
  price: number
  loan: number
  /** Det salget av dagens bolig gir etter salgskostnader og restgjeld */
  saleProceeds: number
  /** Slik betales det som ikke dekkes av salget. fromGain er bruttouttaket, inkludert skatten. */
  purchase: Withdrawal
  /** Fondet rett etter kjøpet, inkludert ubrukte penger fra konto */
  startFund: number
  /** Fondet går i minus: budsjettet dekker ikke boligkostnaden */
  underfunded: boolean
}

export interface Withdrawal {
  fromCash: number
  fromDeposits: number
  fromGain: number
  tax: number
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

/** Tar `amount` fra konto først, så innskudd i fondet (skattefritt), til slutt gevinst med skatt. */
const withdraw = (amount: number, cash: number, deposited: number, holdings: number): Withdrawal => {
  const fromCash = Math.min(amount, cash)
  const fromDeposits = Math.max(0, Math.min(amount - fromCash, deposited, holdings))
  // Bare gevinst som faktisk finnes kan tas ut og skattlegges. Resten er penger man mangler.
  const fromGain = Math.min(
    (amount - fromCash - fromDeposits) / (1 - TAX.shareGain),
    Math.max(0, holdings - fromDeposits),
  )
  return { fromCash, fromDeposits, fromGain, tax: fromGain * TAX.shareGain }
}

export function simulate(input: Inputs, scenario: Scenario, market?: Market): Result {
  const alreadyOwns = scenario === 'stay' || scenario === 'moveOwn' || scenario === 'moveWithUnit'
  const withUnit = scenario === 'ownWithUnit' || scenario === 'moveWithUnit'
  const newPrice = {
    rent: 0,
    own: input.priceOwn,
    ownWithUnit: input.priceWithUnit,
    stay: 0,
    moveOwn: input.nextPrice,
    moveWithUnit: input.nextPriceWithUnit,
  }[scenario]
  const buys = scenario !== 'rent' && scenario !== 'stay'
  const buyYear = alreadyOwns ? input.moveYear : 0
  // Alle alternativene for eiere sammenlignes det året byttet skjer.
  const compareYear = alreadyOwns ? Math.min(input.moveYear, input.years - 1) : 0

  // ponytail: penger på konto settes rett i fondet. Egen sparekonto hvis bufferen skal holdes utenfor.
  let fund = input.cash + input.holdings
  let basis = input.cash + input.deposited
  let shield = 0
  let homeValue = alreadyOwns ? input.currentValue : 0
  let debt = alreadyOwns ? input.currentDebt : 0
  let loanEndYear = alreadyOwns ? input.currentYearsLeft : 0
  let rentalUnit = alreadyOwns ? input.currentRentalIncome : 0
  /** Hva en bolig koster nå, sammenlignet med i dag */
  let marketIndex = 1
  let price = 0
  let loan = 0
  let saleProceeds = 0
  let purchase: Withdrawal = { fromCash: 0, fromDeposits: 0, fromGain: 0, tax: 0 }
  let startFund = fund
  let underfunded = false

  const buy = () => {
    price = newPrice * marketIndex
    // Salg av egen primærbolig er skattefritt. Er gjelden større enn salgssummen, blir beløpet negativt.
    saleProceeds = alreadyOwns ? homeValue * (1 - input.saleCost / 100) - debt : 0
    const extra = alreadyOwns ? input.extraEquity : input.equity
    const equity = Math.min(saleProceeds + extra, price)
    loan = price - Math.max(0, equity)
    const fromSavings = alreadyOwns ? extra - Math.min(0, saleProceeds) : Math.max(0, equity)
    const amount = fromSavings + (price * input.documentFee) / 100
    purchase = alreadyOwns
      ? withdraw(amount, 0, basis, fund)
      : withdraw(amount, input.cash, input.deposited, input.holdings)
    // Det salget gir ut over kjøpesummen, settes i fondet.
    const surplus = Math.max(0, saleProceeds + extra - price)
    fund += surplus - amount - purchase.tax
    basis += surplus - purchase.fromCash - purchase.fromDeposits
    startFund = fund
    underfunded ||= fund < 0
    homeValue = price
    debt = loan
    loanEndYear = buyYear + input.loanYears
    rentalUnit = withUnit ? input.rentalIncome : 0
  }

  const fundAfterTax = () => fund - Math.max(0, fund - basis - shield) * TAX.shareGain
  const homeAfterSale = () => (homeValue > 0 || debt > 0 ? homeValue * (1 - input.saleCost / 100) - debt : 0)
  const netWorth = () => fundAfterTax() + homeAfterSale()

  if (buys && buyYear === 0) buy()
  const series = [netWorth()]
  let comparedCost = 0
  let comparedBudget = 0

  for (let year = 0; year < input.years; year++) {
    const priceIndex = (1 + input.inflation / 100) ** year
    const rent = scenario === 'rent' ? input.monthlyRent * priceIndex : 0
    const budget = input.monthlyBudget * (1 + input.budgetGrowth / 100) ** year
    // Uten `market` brukes de forventede verdiene hvert år.
    const loanMonthly = monthlyRate(market?.loan[year] ?? input.loanRate)
    const fundMonthly = monthlyRate(market ? market.fund[year] : input.fundReturn - input.fundFee)
    const homeGrowth = market?.home[year] ?? input.appreciation
    const homeMonthly = monthlyRate(homeGrowth)
    // Terminbeløpet følger renten: annuitet av restgjelden over resten av løpetiden.
    const payment = annuity(debt, loanMonthly, Math.max(1, (loanEndYear - year) * 12))

    for (let month = 0; month < 12; month++) {
      let housingCost = rent
      if (scenario !== 'rent') {
        const interest = debt * loanMonthly
        const paid = Math.min(payment, debt + interest)
        debt -= paid - interest
        const running =
          input.municipalAndInsurance * priceIndex + (homeValue * input.maintenance) / 100 / 12
        const rentalIncome = rentalUnit * priceIndex * (1 - input.vacancy / 100)
        housingCost = paid - interest * TAX.interestDeduction + running - rentalIncome
        homeValue *= 1 + homeMonthly
      }
      if (year === compareYear) comparedCost += housingCost

      const deposit = budget - housingCost
      // Går fondet i minus, er det gjeld som koster lånerenten, ikke aksjeavkastningen.
      fund = fund * (1 + (fund < 0 ? loanMonthly : fundMonthly)) + deposit
      // Uttak fra aksjesparekonto tar innskudd først, skattefritt.
      basis = Math.max(0, basis + deposit)
      underfunded ||= fund < 0
    }

    if (year === compareYear) comparedBudget = budget
    marketIndex *= 1 + homeGrowth / 100
    fund -= wealthTax(fund, homeValue, debt, input.persons)
    // ponytail: skjerming beregnes av saldo innskudd ved årsslutt, ikke laveste innskudd i året.
    shield += (basis + shield) * TAX.shield
    if (buys && buyYear === year + 1) buy()
    series.push(netWorth())
  }

  return {
    netWorth: series,
    monthlyHousingCost: comparedCost / 12,
    monthlyToFund: comparedBudget - comparedCost / 12,
    finalFund: fundAfterTax(),
    finalHome: homeAfterSale(),
    price,
    loan,
    saleProceeds,
    purchase,
    startFund,
    underfunded,
  }
}
