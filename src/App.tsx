import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { ComparisonTable } from './ComparisonTable.tsx'
import { FIELDS, GROUPS, normalize } from './fields.ts'
import { DEFAULTS, MODES, SCENARIOS, simulate, type Inputs, type Mode, type Scenario } from './model.ts'
import { NumberField } from './NumberField.tsx'
import { COLORS, kr, percent } from './presentation.ts'
import { SavedScenarios } from './SavedScenarios.tsx'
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

const toUrl = (text: Record<keyof Inputs, string>, hidden: Scenario[], mode: Mode) =>
  `${window.location.pathname}#${toQuery(text, hidden, mode)}`

export function App() {
  const [shared] = useState(readUrl)
  // Tekst beholdes i state slik at feltet kan være tomt mens man skriver.
  const [text, setText] = useState(() => ({ ...toText(DEFAULTS), ...shared.values }))
  const [hidden, setHidden] = useState<Scenario[]>(shared.hidden)
  const [mode, setMode] = useState<Mode>(shared.mode)

  // Forsinket, siden nettlesere begrenser hvor ofte replaceState kan kalles (glidebrytere gir mange endringer).
  useEffect(() => {
    const timer = setTimeout(() => {
      const unchanged = toQuery(text, hidden, mode) === toQuery(toText(DEFAULTS), [])
      window.history.replaceState(null, '', unchanged ? window.location.pathname : toUrl(text, hidden, mode))
    }, 300)
    return () => clearTimeout(timer)
  }, [text, hidden, mode])

  const reset = () => {
    setText(toText(DEFAULTS))
    setHidden([])
  }

  const load = (query: string) => {
    const scenario = fromQuery(query)
    setText({ ...toText(DEFAULTS), ...scenario.values })
    setHidden(scenario.hidden)
    setMode(scenario.mode)
  }

  const toggle = (scenario: Scenario) =>
    setHidden(hidden.includes(scenario) ? hidden.filter((s) => s !== scenario) : [...hidden, scenario])

  const input = { ...DEFAULTS }
  for (const field of FIELDS) input[field.key] = normalize(field, text[field.key]) ?? DEFAULTS[field.key]

  // 1000 simuleringer tar litt tid, så de får ligge et steg bak mens man skriver eller drar.
  const simulationKey = useDeferredValue(JSON.stringify({ input, mode }))
  const uncertainty = useMemo(() => {
    const deferred = JSON.parse(simulationKey) as { input: Inputs; mode: Mode }
    return estimateUncertainty(deferred.input, MODES[deferred.mode].scenarios)
  }, [simulationKey])

  const scenarios: readonly Scenario[] = MODES[mode].scenarios
  // Rett etter et fanebytte mangler simuleringene for de nye alternativene et øyeblikk.
  const simulated = scenarios.filter((s) => !hidden.includes(s) && uncertainty.finals[s])
  const shares = winShares(uncertainty.finals, simulated)

  const results = scenarios.map((scenario) => {
    const result = simulate(input, scenario)
    const final = result.netWorth[input.years]
    const [low, high] = uncertainty.bands[scenario]?.at(-1) ?? [final, final]
    return { scenario, ...result, final, low, high, winShare: shares.get(scenario) ?? 0 }
  })
  const visible = results.filter((r) => !hidden.includes(r.scenario))
  const [best, runnerUp] = [...visible].sort((a, b) => b.final - a.final)

  const movesTooLate = mode === 'owner' && input.moveYear > input.years
  const warnings = [
    movesTooLate && 'Kjøpet skjer etter at tidshorisonten er over, så det er ikke med i tallene.',
    ...visible.flatMap((r) => {
      const name = SCENARIOS[r.scenario]
      return [
        r.startFund < 0 && `${name}: konto og fond dekker ikke egenkapital, dokumentavgift og skatt på uttaket.`,
        r.loan > r.price * 0.9 && `${name}: egenkapitalen er under 10 %, som normalt kreves for lån.`,
        r.underfunded && r.startFund >= 0 && `${name}: månedsbeløpet dekker ikke boligutgiften, og fondet går i minus.`,
      ]
    }),
  ].filter((w) => typeof w === 'string')

  return (
    <>
      <header>
        <div>
          <h1>Bolig eller aksjefond?</h1>
          <p>Hva har du igjen om {input.years} år, etter skatt, gjeld og salgskostnader?</p>
        </div>
        <ShareButton url={() => toUrl(text, hidden, mode)} />
      </header>

      <nav aria-label="Din situasjon">
        {(Object.keys(MODES) as Mode[]).map((key) => (
          <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>
            {MODES[key].label}
          </button>
        ))}
      </nav>

      <main>
        <aside>
          <SavedScenarios currentQuery={() => toQuery(text, hidden, mode)} onLoad={load} />
          {GROUPS[mode].map((group) => (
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
              mode={mode}
              years={input.years}
              moveYear={input.moveYear}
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

          <Sources mode={mode} />
        </section>
      </main>
    </>
  )
}
