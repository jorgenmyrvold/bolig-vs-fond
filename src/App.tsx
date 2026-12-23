import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { ComparisonTable } from './ComparisonTable.tsx'
import { FIELDS, GROUPS, normalize } from './fields.ts'
import { DEFAULTS, SCENARIOS, simulate, type Inputs, type Scenario } from './model.ts'
import { NumberField } from './NumberField.tsx'
import { COLORS, kr, percent, SCENARIO_KEYS } from './presentation.ts'
import { ShareButton } from './ShareButton.tsx'
import { fromQuery, toQuery } from './share.ts'
import { Sources } from './Sources.tsx'
import { estimateUncertainty, PATHS, winShares } from './uncertainty.ts'

// Grafbiblioteket er det meste av koden, så det lastes etter at resten av siden vises.
const NetWorthChart = lazy(() => import('./NetWorthChart.tsx').then((m) => ({ default: m.NetWorthChart })))

const toText = (values: Inputs) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])) as Record<keyof Inputs, string>

/** Verdiene ligger etter #, som ikke sendes til serveren. Eldre lenker bruker ?. */
const readUrl = () => fromQuery(window.location.hash.slice(1) || window.location.search)

const toUrl = (text: Record<keyof Inputs, string>, hidden: Scenario[]) =>
  `${window.location.pathname}#${toQuery(text, hidden)}`

export function App() {
  const [shared] = useState(readUrl)
  // Tekst beholdes i state slik at feltet kan være tomt mens man skriver.
  const [text, setText] = useState(() => ({ ...toText(DEFAULTS), ...shared.values }))
  const [hidden, setHidden] = useState<Scenario[]>(shared.hidden)

  // Forsinket, siden nettlesere begrenser hvor ofte replaceState kan kalles (glidebrytere gir mange endringer).
  useEffect(() => {
    const timer = setTimeout(() => {
      const unchanged = toQuery(text, hidden) === toQuery(toText(DEFAULTS), [])
      window.history.replaceState(null, '', unchanged ? window.location.pathname : toUrl(text, hidden))
    }, 300)
    return () => clearTimeout(timer)
  }, [text, hidden])

  const reset = () => {
    setText(toText(DEFAULTS))
    setHidden([])
  }

  const toggle = (scenario: Scenario) =>
    setHidden(hidden.includes(scenario) ? hidden.filter((s) => s !== scenario) : [...hidden, scenario])

  const input = { ...DEFAULTS }
  for (const field of FIELDS) input[field.key] = normalize(field, text[field.key]) ?? DEFAULTS[field.key]

  // 1000 simuleringer tar litt tid, så de får ligge et steg bak mens man skriver eller drar.
  const simulationKey = useDeferredValue(JSON.stringify(input))
  const uncertainty = useMemo(() => estimateUncertainty(JSON.parse(simulationKey) as Inputs), [simulationKey])

  const shownScenarios = SCENARIO_KEYS.filter((s) => !hidden.includes(s))
  const shares = winShares(uncertainty.finals, shownScenarios)

  const results = SCENARIO_KEYS.map((scenario) => {
    const result = simulate(input, scenario)
    const [low, high] = uncertainty.bands[scenario].at(-1)!
    return { scenario, ...result, final: result.netWorth[input.years], low, high, winShare: shares.get(scenario) ?? 0 }
  })
  const visible = results.filter((r) => !hidden.includes(r.scenario))
  const [best, runnerUp] = [...visible].sort((a, b) => b.final - a.final)

  const warnings = visible.flatMap((r) => {
    const name = SCENARIOS[r.scenario]
    const price = r.scenario === 'own' ? input.priceOwn : input.priceWithUnit
    return [
      r.startFund < 0 && `${name}: konto og fond dekker ikke egenkapital, dokumentavgift og skatt på uttaket.`,
      r.scenario !== 'rent' && r.loan > price * 0.9 && `${name}: egenkapitalen er under 10 %, som normalt kreves for lån.`,
      r.underfunded && r.startFund >= 0 && `${name}: månedsbeløpet dekker ikke boligutgiften, og fondet går tomt.`,
    ].filter((w) => typeof w === 'string')
  })

  return (
    <>
      <header>
        <div>
          <h1>Bolig eller aksjefond?</h1>
          <p>Hva har du igjen om {input.years} år, etter skatt, gjeld og salgskostnader?</p>
        </div>
        <ShareButton url={() => toUrl(text, hidden)} />
      </header>

      <main>
        <aside>
          {GROUPS.map((group) => (
            <details key={group.title} open={group.open}>
              <summary>{group.title}</summary>
              {group.fields.map((field) => (
                <NumberField
                  key={field.key}
                  field={field}
                  value={text[field.key]}
                  onChange={(value) => setText((current) => ({ ...current, [field.key]: value }))}
                />
              ))}
            </details>
          ))}
          <button type="button" onClick={reset}>Tilbakestill</button>
        </aside>

        <section className="results">
          {best && runnerUp && (
            <p className="verdict" style={{ borderColor: COLORS[best.scenario] }}>
              <strong style={{ color: COLORS[best.scenario] }}>{SCENARIOS[best.scenario]}</strong> gir{' '}
              <strong>{kr(best.final - runnerUp.final)}</strong> mer enn {SCENARIOS[runnerUp.scenario].toLowerCase()} etter{' '}
              {input.years} år. Det ender best i {percent.format(best.winShare)} av simuleringene.
            </p>
          )}

          <div className="panel compare">
            <h2>Side om side</h2>
            <p>
              Alle bruker {kr(input.monthlyBudget)} per måned på bolig og fond, og starter med{' '}
              {kr(input.cash + input.holdings)}.
            </p>
            <ComparisonTable
              results={results}
              hidden={hidden}
              onToggle={toggle}
              years={input.years}
              confidence={input.confidence}
              bestFinal={best?.final}
            />
          </div>

          {warnings.map((w) => <p key={w} role="alert">{w}</p>)}

          <div className="panel">
            <h2>Utvikling i netto formue</h2>
            <Suspense fallback={<div className="chart-loading">Laster graf …</div>}>
              <NetWorthChart results={visible} years={input.years} bands={uncertainty.bands} />
            </Suspense>
            <p className="chart-note">
              Linjen er beregningen med forventede verdier. Feltet rundt viser hvor {input.confidence} % av{' '}
              {PATHS} simulerte fremtider havner.
            </p>
          </div>

          <Sources />
        </section>
      </main>
    </>
  )
}
