import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULTS, simulate } from './src/model.ts'
import { parseSaved, upsert } from './src/saved.ts'
import { canonical, fromQuery, toQuery } from './src/share.ts'

test('canonical ser bort fra rekkefølge, manglende standardverdier og skrivemåte', () => {
  assert.equal(canonical('loanRate=5.50&hidden=own,rent'), canonical('hidden=rent,own'))
  assert.notEqual(canonical('loanRate=4'), canonical(''))
})

test('lagrede scenarioer tåler skadet innhold og erstatter samme navn', () => {
  assert.deepEqual(parseSaved('ikke json'), [])
  assert.deepEqual(parseSaved('{"name":"a"}'), [])
  assert.deepEqual(parseSaved('[null,{"name":1},{"name":"a","query":"q"}]'), [{ name: 'a', query: 'q' }])
  assert.deepEqual(upsert([{ name: 'a', query: 'gammel' }], { name: 'a', query: 'ny' }), [{ name: 'a', query: 'ny' }])
})
import { estimateUncertainty, makeMarkets, winShares } from './src/uncertainty.ts'

test('uten svingninger faller usikkerhetsfeltet sammen med beregningen', () => {
  const input = { ...DEFAULTS, fundVolatility: 0, houseVolatility: 0, rateVolatility: 0 }
  const expected = simulate(input, 'ownWithUnit').netWorth.at(-1)!
  const [low, high] = estimateUncertainty(input, ['ownWithUnit'], 5).bands.ownWithUnit!.at(-1)!
  assert.ok(Math.abs(low - expected) < 1 && Math.abs(high - expected) < 1)
})

test('simuleringen gir oppgitt spredning rundt forventningen og er reproduserbar', () => {
  const markets = makeMarkets(DEFAULTS, 2000)
  const logs = markets.flatMap((m) => m.fund.map((r) => Math.log1p(r / 100)))
  const mean = logs.reduce((a, b) => a + b, 0) / logs.length
  const sd = Math.sqrt(logs.reduce((a, b) => a + (b - mean) ** 2, 0) / logs.length)
  assert.ok(Math.abs(mean - Math.log1p(0.067)) < 0.002 && Math.abs(sd - 0.16) < 0.002)
  assert.deepEqual(makeMarkets(DEFAULTS, 3), markets.slice(0, 3))

  const { bands, finals } = estimateUncertainty(DEFAULTS, ['rent', 'own', 'ownWithUnit'], 500)
  const [low, high] = bands.rent!.at(-1)!
  const expected = simulate(DEFAULTS, 'rent').netWorth.at(-1)!
  assert.ok(low < expected && expected < high)
  const shares = [...winShares(finals, ['rent', 'own', 'ownWithUnit']).values()]
  assert.ok(Math.abs(shares.reduce((a, b) => a + b) - 1) < 1e-9)
})

test('delt lenke gir samme scenario, og ugyldige verdier ignoreres', () => {
  const values = Object.fromEntries(Object.entries({ ...DEFAULTS, loanRate: 4.7 }).map(([k, v]) => [k, String(v)]))
  const restored = fromQuery(toQuery(values as Parameters<typeof toQuery>[0], ['rent']))
  assert.deepEqual(restored, { values, hidden: ['rent'], mode: 'first' })
  assert.equal(fromQuery(toQuery(values as Parameters<typeof toQuery>[0], [], 'owner')).mode, 'owner')
  assert.deepEqual(fromQuery('?years=abc&unknown=1&hidden=toString&mode=toString'), { values: {}, hidden: [], mode: 'first' })
  // Det som vises skal være det som regnes med
  assert.deepEqual(fromQuery('fundReturn=1000&persons=1.6&equity=0x10').values, {
    fundReturn: '30', persons: '2', equity: '16',
  })
})

test('eier: salg, dokumentavgift og nytt lån på kjøpstidspunktet', () => {
  const input = {
    ...flat, years: 10, moveYear: 3, appreciation: 10, currentValue: 4_000_000, currentDebt: 0, nextPrice: 6_000_000,
    extraEquity: 100_000, cash: 500_000, holdings: 0, deposited: 0, documentFee: 2.5, saleCost: 2,
  }
  const move = simulate(input, 'moveOwn')
  const growth = 1.1 ** 3
  assert.equal(Math.round(move.price), Math.round(6_000_000 * growth))
  assert.equal(Math.round(move.saleProceeds), Math.round(4_000_000 * growth * 0.98))
  assert.equal(Math.round(move.loan), Math.round(move.price - move.saleProceeds - 100_000))
  assert.equal(Math.round(move.purchase.fromDeposits), Math.round(100_000 + move.price * 0.025))

  // Frem til byttet er alternativene like
  const stay = simulate(input, 'stay')
  assert.deepEqual(move.netWorth.slice(0, 3), stay.netWorth.slice(0, 3))
  assert.ok(move.netWorth[3] < stay.netWorth[3])
  // Kjøp etter tidshorisonten skjer ikke
  assert.deepEqual(simulate({ ...input, moveYear: 15 }, 'moveOwn').netWorth, stay.netWorth)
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
