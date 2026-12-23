import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULTS, simulate } from './src/model.ts'
import { fromQuery, toQuery } from './src/share.ts'

test('delt lenke gir samme scenario, og ugyldige verdier ignoreres', () => {
  const values = Object.fromEntries(Object.entries({ ...DEFAULTS, loanRate: 4.7 }).map(([k, v]) => [k, String(v)]))
  const restored = fromQuery(toQuery(values as Parameters<typeof toQuery>[0], ['rent']))
  assert.deepEqual(restored, { values, hidden: ['rent'] })
  assert.deepEqual(fromQuery('?years=abc&unknown=1&hidden=toString'), { values: {}, hidden: [] })
  // Det som vises skal være det som regnes med
  assert.deepEqual(fromQuery('fundReturn=1000&persons=1.6&equity=0x10').values, {
    fundReturn: '30', persons: '2', equity: '16',
  })
})

test('manglende penger skattlegges ikke som gevinst', () => {
  const { purchase, startFund } = simulate(
    { ...flat, holdings: 100_000, deposited: 100_000, priceOwn: 5_000_000, equity: 500_000, documentFee: 0 },
    'own',
  )
  assert.equal(purchase.tax, 0)
  assert.equal(startFund, -400_000)
})

// Budsjett lik husleien: den som leier sparer ingenting.
const flat = { ...DEFAULTS, inflation: 0, fundFee: 0, monthlyBudget: DEFAULTS.monthlyRent, cash: 0 }

test('kjøpet betales fra konto, så innskudd, så gevinst med skatt', () => {
  const input = {
    ...flat, cash: 500_000, holdings: 1_000_000, deposited: 200_000, priceOwn: 5_000_000, equity: 800_000, documentFee: 0,
  }
  const { purchase, startFund } = simulate(input, 'own')
  assert.deepEqual([purchase.fromCash, purchase.fromDeposits], [500_000, 200_000])
  // 100 000 netto fra gevinsten
  assert.equal(Math.round(purchase.fromGain - purchase.tax), 100_000)
  assert.equal(Math.round(startFund), Math.round(800_000 - 100_000 / (1 - 0.3784)))
})

test('gevinst på fond skattlegges etter skjerming', () => {
  const { netWorth } = simulate({ ...flat, years: 1, holdings: 100_000, deposited: 100_000, fundReturn: 10 }, 'rent')
  // 10 000 i gevinst, 3 600 skjermet, 37,84 % skatt på resten
  assert.equal(Math.round(netWorth[1]), Math.round(110_000 - 6_400 * 0.3784))
})

test('lånet er nedbetalt etter nedbetalingstiden og rentefradrag trekkes fra', () => {
  const input = {
    ...flat, years: 10, loanYears: 10, priceOwn: 2_000_000, equity: 1_000_000, holdings: 1_000_000,
    deposited: 1_000_000, documentFee: 0, municipalAndInsurance: 0, maintenance: 0, appreciation: 0, saleCost: 0,
    fundReturn: 0, monthlyRent: 20_000, monthlyBudget: 20_000,
  }
  const own = simulate(input, 'own')
  const zeroRate = simulate({ ...input, loanRate: 0 }, 'own')
  assert.ok(Math.abs(zeroRate.monthlyHousingCost - 1_000_000 / 120) < 0.01)
  // Boligen (2 mill.) pluss spart differanse: 10 år x 20 000 husleie minus lånekostnad
  assert.equal(Math.round(zeroRate.netWorth[10]), 2_000_000 + 2_400_000 - 1_000_000)
  assert.ok(own.netWorth[10] < zeroRate.netWorth[10])
})
