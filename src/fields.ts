import type { Inputs, Mode } from './model.ts'

export interface Field {
  key: keyof Inputs
  label: string
  unit: 'kr' | '%' | 'år' | 'pers.'
  min: number
  max: number
  step?: number
  /** Glidebryter med dette intervallet, for tallene man oftest vil leke med */
  slider?: [min: number, max: number]
  /** Kort referansetall fra kildene nederst på siden */
  hint?: string
}

interface Group {
  title: string
  open?: boolean
  fields: Field[]
}

const MARKET: Group = {
  title: 'Markedet',
  open: true,
  fields: [
    { key: 'years', label: 'Tidshorisont', unit: 'år', min: 1, max: 40, step: 1, slider: [1, 40] },
    { key: 'fundReturn', label: 'Avkastning aksjefond', unit: '%', min: -20, max: 30, step: 0.5, slider: [0, 15], hint: 'Finans Norge: 4,5 % over prisveksten, ca. 7 % med 2,5 % prisvekst' },
    { key: 'appreciation', label: 'Verdistigning bolig', unit: '%', min: -20, max: 30, step: 0.5, slider: [-2, 10], hint: 'SSB: 4,3 % (10 år), 5,3 % (20 år), 6,5 % (30 år)' },
    { key: 'loanRate', label: 'Effektiv rente', unit: '%', min: 0, max: 20, step: 0.1, slider: [0, 12], hint: 'SSB: nye flytende boliglån 5,4 % (okt. 2026)' },
  ],
}

const SAVINGS: Field[] = [
  { key: 'monthlyBudget', label: 'Til bolig og sparing per måned', unit: 'kr', min: 0, max: 1_000_000 },
  { key: 'cash', label: 'Penger på konto i dag', unit: 'kr', min: 0, max: 100_000_000 },
  { key: 'holdings', label: 'Verdi av aksjefond i dag', unit: 'kr', min: 0, max: 100_000_000 },
  { key: 'deposited', label: 'Herav innskutt beløp', unit: 'kr', min: 0, max: 100_000_000, hint: 'Kan tas ut skattefritt fra aksjesparekonto' },
]

const RENTAL_INCOME: Field = { key: 'rentalIncome', label: 'Leieinntekt per måned', unit: 'kr', min: 0, max: 200_000 }
const LOAN_YEARS: Field = { key: 'loanYears', label: 'Nedbetalingstid', unit: 'år', min: 1, max: 40, step: 1 }

const COMMON: Group[] = [
  {
    title: 'Usikkerhet',
    open: true,
    fields: [
      { key: 'confidence', label: 'Andel av utfallene i feltet på grafen', unit: '%', min: 50, max: 95, step: 5, slider: [50, 95], hint: '80 % betyr at 1 av 10 simuleringer havner over feltet og 1 av 10 under' },
      { key: 'fundVolatility', label: 'Årlig svingning aksjefond (standardavvik)', unit: '%', min: 0, max: 40, step: 1, hint: 'Ca. 2 av 3 år havner innenfor forventet avkastning ± dette. Finans Norge: 16 %' },
      { key: 'houseVolatility', label: 'Årlig svingning boligpris (standardavvik)', unit: '%', min: 0, max: 20, step: 0.5, hint: 'SSB 1992–2025: 4 %' },
      { key: 'rateVolatility', label: 'Svingning i renten (standardavvik, prosentpoeng)', unit: '%', min: 0, max: 5, step: 0.1, hint: 'SSB 2002–2025: 1,5' },
    ],
  },
  {
    title: 'Flere detaljer',
    fields: [
      { key: 'budgetGrowth', label: 'Årlig økning i månedsbeløpet', unit: '%', min: 0, max: 15, step: 0.5 },
      { key: 'municipalAndInsurance', label: 'Kommunale avg., forsikring m.m. per måned', unit: 'kr', min: 0, max: 100_000 },
      { key: 'maintenance', label: 'Vedlikehold per år, av boligverdi', unit: '%', min: 0, max: 10, step: 0.1 },
      { key: 'vacancy', label: 'Tomgang i utleien', unit: '%', min: 0, max: 100, step: 1 },
      { key: 'documentFee', label: 'Dokumentavgift', unit: '%', min: 0, max: 5, step: 0.5 },
      { key: 'saleCost', label: 'Salgskostnader', unit: '%', min: 0, max: 10, step: 0.5 },
      { key: 'fundFee', label: 'Forvaltningsgebyr fond', unit: '%', min: 0, max: 5, step: 0.1 },
      { key: 'inflation', label: 'Prisvekst leie og kostnader', unit: '%', min: 0, max: 15, step: 0.1, hint: 'SSB KPI: 3,3 % (10 år), 2,6 % (20 år), 2,4 % (30 år)' },
      { key: 'persons', label: 'Antall skattytere', unit: 'pers.', min: 1, max: 2, step: 1 },
    ],
  },
]

export const GROUPS: Record<Mode, Group[]> = {
  first: [
    MARKET,
    {
      title: 'Din økonomi',
      open: true,
      fields: [...SAVINGS, { key: 'monthlyRent', label: 'Husleie per måned', unit: 'kr', min: 0, max: 200_000 }],
    },
    {
      title: 'Kjøp og lån',
      open: true,
      fields: [
        { key: 'priceOwn', label: 'Pris uten utleiedel', unit: 'kr', min: 0, max: 100_000_000 },
        { key: 'priceWithUnit', label: 'Pris med utleiedel', unit: 'kr', min: 0, max: 100_000_000 },
        { key: 'equity', label: 'Egenkapital', unit: 'kr', min: 0, max: 100_000_000, hint: 'Betales med konto først, så fond. Dokumentavgift kommer i tillegg.' },
        RENTAL_INCOME,
        LOAN_YEARS,
      ],
    },
    ...COMMON,
  ],
  owner: [
    MARKET,
    {
      title: 'Boligen du har i dag',
      open: true,
      fields: [
        { key: 'currentValue', label: 'Verdi i dag', unit: 'kr', min: 0, max: 100_000_000 },
        { key: 'currentDebt', label: 'Restgjeld', unit: 'kr', min: 0, max: 100_000_000 },
        { key: 'currentYearsLeft', label: 'Gjenstående nedbetalingstid', unit: 'år', min: 1, max: 40, step: 1 },
        { key: 'currentRentalIncome', label: 'Leieinntekt per måned i dag', unit: 'kr', min: 0, max: 200_000, hint: '0 hvis du ikke leier ut' },
      ],
    },
    { title: 'Din økonomi', open: true, fields: SAVINGS },
    {
      title: 'Neste kjøp',
      open: true,
      fields: [
        { key: 'moveYear', label: 'Kjøpes om', unit: 'år', min: 0, max: 20, step: 1, slider: [0, 20], hint: '0 betyr nå' },
        { key: 'nextPrice', label: 'Pris uten utleiedel', unit: 'kr', min: 0, max: 100_000_000, hint: 'I dagens kroner. Stiger med boligmarkedet frem til kjøpet.' },
        { key: 'nextPriceWithUnit', label: 'Pris med utleiedel', unit: 'kr', min: 0, max: 100_000_000, hint: 'I dagens kroner' },
        { key: 'extraEquity', label: 'Ekstra egenkapital fra konto og fond', unit: 'kr', min: 0, max: 100_000_000, hint: 'Kommer i tillegg til det salget gir. Dokumentavgift betales også herfra.' },
        RENTAL_INCOME,
        LOAN_YEARS,
      ],
    },
    ...COMMON,
  ],
}

export const FIELDS = [...new Map(Object.values(GROUPS).flat().flatMap((g) => g.fields).map((f) => [f.key, f])).values()]

/** Tallet slik det brukes i beregningen, eller undefined hvis teksten ikke er et tall. */
export const normalize = ({ min, max, step }: Field, text: string) => {
  const value = Number(text)
  if (!text.trim() || !Number.isFinite(value)) return undefined
  const clamped = Math.min(max, Math.max(min, value))
  return step === 1 ? Math.round(clamped) : clamped
}
