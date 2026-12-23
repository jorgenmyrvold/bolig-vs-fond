import { useEffect, useState } from 'react'
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { DEFAULTS, SCENARIOS, TAX, simulate, type Inputs, type Scenario } from './model.ts'
import { fromQuery, toQuery } from './share.ts'

interface Field {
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

const GROUPS: { title: string; open?: boolean; fields: Field[] }[] = [
  {
    title: 'Markedet',
    open: true,
    fields: [
      { key: 'years', label: 'Tidshorisont', unit: 'år', min: 1, max: 40, step: 1, slider: [1, 40] },
      { key: 'fundReturn', label: 'Avkastning aksjefond', unit: '%', min: -20, max: 30, step: 0.5, slider: [0, 15], hint: 'Finans Norge: 4,5 % over prisveksten, ca. 7 % med 2,5 % prisvekst' },
      { key: 'appreciation', label: 'Verdistigning bolig', unit: '%', min: -20, max: 30, step: 0.5, slider: [-2, 10], hint: 'SSB: 4,3 % (10 år), 5,3 % (20 år), 6,5 % (30 år)' },
      { key: 'loanRate', label: 'Effektiv rente', unit: '%', min: 0, max: 20, step: 0.1, slider: [0, 12], hint: 'SSB: nye flytende boliglån 5,4 % (okt. 2026)' },
    ],
  },
  {
    title: 'Din økonomi',
    open: true,
    fields: [
      { key: 'monthlyBudget', label: 'Til bolig og sparing per måned', unit: 'kr', min: 0, max: 1_000_000 },
      { key: 'cash', label: 'Penger på konto i dag', unit: 'kr', min: 0, max: 100_000_000 },
      { key: 'holdings', label: 'Verdi av aksjefond i dag', unit: 'kr', min: 0, max: 100_000_000 },
      { key: 'deposited', label: 'Herav innskutt beløp', unit: 'kr', min: 0, max: 100_000_000, hint: 'Kan tas ut skattefritt fra aksjesparekonto' },
      { key: 'monthlyRent', label: 'Husleie per måned', unit: 'kr', min: 0, max: 200_000 },
    ],
  },
  {
    title: 'Kjøp og lån',
    open: true,
    fields: [
      { key: 'priceOwn', label: 'Pris uten utleiedel', unit: 'kr', min: 0, max: 100_000_000 },
      { key: 'priceWithUnit', label: 'Pris med utleiedel', unit: 'kr', min: 0, max: 100_000_000 },
      { key: 'equity', label: 'Egenkapital', unit: 'kr', min: 0, max: 100_000_000, hint: 'Betales med konto først, så fond. Dokumentavgift kommer i tillegg.' },
      { key: 'rentalIncome', label: 'Leieinntekt per måned', unit: 'kr', min: 0, max: 200_000 },
      { key: 'loanYears', label: 'Nedbetalingstid', unit: 'år', min: 1, max: 40, step: 1 },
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

const SOURCES: [url: string, title: string, note: string][] = [
  ['https://www.ssb.no/statbank/table/07230', 'SSB tabell 07230: Prisindeks for brukte boliger', 'Grunnlaget for boligprisveksten over.'],
  ['https://www.ssb.no/statbank/table/14711', 'SSB tabell 14711: Konsumprisindeksen', 'Grunnlaget for prisveksten over.'],
  ['https://www.ssb.no/statbank/table/10748', 'SSB tabell 10748: Renter på nye boliglån', 'Flytende rente på nedbetalingslån til husholdninger var 5,39 % i oktober 2026.'],
  [
    'https://www.finansnorge.no/artikler/2026/02/revidert-bransjeavtale-om-avkastningsprognoser/',
    'Finans Norge: Avtale om avkastningsprognoser (februar 2026)',
    'Forventet realavkastning for aksjer er 4,5 % (geometrisk). Prisvekst og gebyr kommer i tillegg.',
  ],
  [
    'https://www.nbim.no/no/investeringene/avkastning/',
    'Norges Bank Investment Management: Oljefondets avkastning',
    'Hele fondet (aksjer og renter) har gitt 6,9 % i året siden 1998, målt i fondets valutakurv.',
  ],
]

const COLORS: Record<Scenario, string> = { rent: '#fbbf24', own: '#818cf8', ownWithUnit: '#34d399' }
const SCENARIO_KEYS = Object.keys(SCENARIOS) as Scenario[]

const whole = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('nb-NO', { notation: 'compact', maximumFractionDigits: 1 })
const kr = (value: number) => `${whole.format(value)} kr`

const toText = (values: Inputs) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])) as Record<keyof Inputs, string>

function NumberField({ field, value, onChange }: { field: Field; value: string; onChange: (value: string) => void }) {
  const [editing, setEditing] = useState(false)
  const isMoney = field.unit === 'kr'
  const id = `field-${field.key}`

  return (
    <div className="field">
      <label htmlFor={id}>{field.label}</label>
      <span className="control">
        <input
          id={id}
          type={isMoney ? 'text' : 'number'}
          inputMode={isMoney ? 'numeric' : 'decimal'}
          min={field.min}
          max={field.max}
          step={field.step}
          // Tusenskille vises bare når feltet ikke redigeres, så markøren ikke hopper.
          value={isMoney && !editing && value !== '' ? whole.format(Number(value)) : value}
          onFocus={(e) => {
            setEditing(true)
            // Marker alt etter at tusenskillene er fjernet, så man kan skrive rett over.
            const element = e.target
            requestAnimationFrame(() => element.select())
          }}
          onBlur={() => setEditing(false)}
          onChange={(e) => onChange(isMoney ? e.target.value.replace(/\D/g, '') : e.target.value)}
        />
        <span>{field.unit}</span>
      </span>
      {field.slider && (
        <input
          type="range"
          aria-label={field.label}
          min={field.slider[0]}
          max={field.slider[1]}
          step={field.step}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {field.hint && <small>{field.hint}</small>}
    </div>
  )
}

function YearTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload.length) return null
  const ranked = [...payload].sort((a, b) => Number(b.value) - Number(a.value))
  const [best, second] = ranked.map((entry) => Number(entry.value))

  return (
    <div className="tooltip">
      <strong>Etter {label} år</strong>
      {second !== undefined && (
        <p>
          <span style={{ color: ranked[0].color }}>{ranked[0].name}</span> er best, {kr(best - second)} foran nummer to
        </p>
      )}
      <table>
        <tbody>
          {ranked.map((entry, index) => (
            <tr key={String(entry.name)}>
              <th scope="row">
                <i style={{ background: entry.color }} />
                {entry.name}
              </th>
              <td>{kr(Number(entry.value))}</td>
              <td className={index ? 'negative' : ''}>
                {ranked.length > 1 && (index ? kr(Number(entry.value) - best) : 'Best')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function App() {
  const [shared] = useState(() => fromQuery(window.location.search))
  // Tekst beholdes i state slik at feltet kan være tomt mens man skriver.
  const [text, setText] = useState(() => ({ ...toText(DEFAULTS), ...shared.values }))
  const [hidden, setHidden] = useState<Scenario[]>(shared.hidden)
  const [shareStatus, setShareStatus] = useState('')

  // Forsinket, siden nettlesere begrenser hvor ofte replaceState kan kalles (glidebrytere gir mange endringer).
  useEffect(() => {
    const timer = setTimeout(() => {
      const query = toQuery(text, hidden)
      const unchanged = query === toQuery(toText(DEFAULTS), [])
      window.history.replaceState(null, '', unchanged ? window.location.pathname : query)
    }, 300)
    return () => clearTimeout(timer)
  }, [text, hidden])

  const share = async () => {
    window.history.replaceState(null, '', toQuery(text, hidden))
    try {
      await navigator.clipboard.writeText(window.location.href)
      setShareStatus('Lenken er kopiert')
    } catch {
      setShareStatus('Kopier lenken fra adressefeltet')
    }
    setTimeout(() => setShareStatus(''), 3000)
  }

  const reset = () => {
    setText(toText(DEFAULTS))
    setHidden([])
  }

  const input = { ...DEFAULTS }
  for (const { key, min, max } of GROUPS.flatMap((g) => g.fields)) {
    const value = text[key] === '' ? DEFAULTS[key] : Number(text[key])
    input[key] = Math.min(max, Math.max(min, value))
  }
  input.years = Math.round(input.years)

  const results = SCENARIO_KEYS.map((s) => ({ scenario: s, ...simulate(input, s), final: 0 }))
  for (const r of results) r.final = r.netWorth[input.years]
  const visible = results.filter((r) => !hidden.includes(r.scenario))
  const [best, runnerUp] = [...visible].sort((a, b) => b.final - a.final)

  const data = Array.from({ length: input.years + 1 }, (_, year) => ({
    year,
    ...Object.fromEntries(visible.map((r) => [r.scenario, Math.round(r.netWorth[year])])),
  }))

  const warnings = visible.flatMap((r) => {
    const name = SCENARIOS[r.scenario]
    const price = r.scenario === 'own' ? input.priceOwn : input.priceWithUnit
    return [
      r.startFund < 0 && `${name}: konto og fond dekker ikke egenkapital, dokumentavgift og skatt på uttaket.`,
      r.scenario !== 'rent' && r.loan > price * 0.9 && `${name}: egenkapitalen er under 10 %, som normalt kreves for lån.`,
      r.underfunded && r.startFund >= 0 && `${name}: månedsbeløpet dekker ikke boligutgiften, og fondet går tomt.`,
    ].filter((w) => typeof w === 'string')
  })

  type Row = [label: string, value: (r: (typeof results)[number]) => number, className?: string]
  const sections: { title: string; rows: Row[] }[] = [
    {
      title: 'Ved kjøp',
      rows: [
        ['Fra konto', (r) => r.purchase.fromCash],
        ['Skattefritt fra fond', (r) => r.purchase.fromDeposits],
        ['Skattepliktig fra fond', (r) => r.purchase.fromGain],
        ['Herav skatt', (r) => r.purchase.tax],
        ['Igjen til fond', (r) => r.startFund],
      ],
    },
    {
      title: 'Per måned, første år',
      rows: [
        ['Boligutgift', (r) => r.monthlyHousingCost],
        ['Spares i fond', (r) => r.monthlyToFund],
      ],
    },
    {
      title: `Etter ${input.years} år`,
      rows: [
        ['Fond etter skatt', (r) => r.finalFund],
        ['Bolig etter salg og restgjeld', (r) => r.finalHome],
        ['Netto formue', (r) => r.final, 'total'],
        ['Mot beste alternativ', (r) => r.final - (best?.final ?? r.final)],
      ],
    },
  ]

  return (
    <>
      <header>
        <div>
          <h1>Bolig eller aksjefond?</h1>
          <p>Hva har du igjen om {input.years} år, etter skatt, gjeld og salgskostnader?</p>
        </div>
        <div className="share">
          <span role="status">{shareStatus}</span>
          <button type="button" onClick={share}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" />
            </svg>
            Del scenario
          </button>
        </div>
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
                  onChange={(value) => setText({ ...text, [field.key]: value })}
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
              {input.years} år.
            </p>
          )}

          <div className="panel compare">
            <h2>Side om side</h2>
            <p>
              Alle bruker {kr(input.monthlyBudget)} per måned på bolig og fond, og starter med{' '}
              {kr(input.cash + input.holdings)}.
            </p>
            <table>
              <thead>
                <tr>
                  <td />
                  {results.map((r) => {
                    const shown = !hidden.includes(r.scenario)
                    return (
                      <th key={r.scenario} scope="col" style={{ borderColor: COLORS[r.scenario] }}>
                        <label>
                          <input
                            type="checkbox"
                            style={{ accentColor: COLORS[r.scenario] }}
                            checked={shown}
                            onChange={() =>
                              setHidden(shown ? [...hidden, r.scenario] : hidden.filter((s) => s !== r.scenario))
                            }
                          />
                          {SCENARIOS[r.scenario]}
                        </label>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              {sections.map((s) => (
                <tbody key={s.title}>
                  <tr>
                    <th colSpan={results.length + 1} scope="colgroup">{s.title}</th>
                  </tr>
                  {s.rows.map(([label, value, className]) => (
                    <tr key={label} className={className}>
                      <th scope="row">{label}</th>
                      {results.map((r) => (
                        <td key={r.scenario} className={hidden.includes(r.scenario) ? 'off' : value(r) < 0 ? 'negative' : ''}>
                          {kr(value(r))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>

          {warnings.map((w) => <p key={w} role="alert">{w}</p>)}

          <div className="panel">
            <h2>Utvikling i netto formue</h2>
            <ResponsiveContainer width="100%" height={380}>
              <AreaChart data={data} margin={{ top: 8, right: 16 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="year" tickFormatter={(y) => `${y} år`} tickLine={false} minTickGap={24} stroke="var(--muted)" />
                <YAxis tickFormatter={(v) => compact.format(v)} width={70} tickLine={false} axisLine={false} stroke="var(--muted)" />
                <Tooltip content={YearTooltip} />
                <Legend verticalAlign="top" height={36} />
                {visible.map((r) => (
                  <Area
                    key={r.scenario}
                    dataKey={r.scenario}
                    name={SCENARIOS[r.scenario]}
                    stroke={COLORS[r.scenario]}
                    fill={COLORS[r.scenario]}
                    fillOpacity={0.08}
                    strokeWidth={2.5}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="panel sources">
            <h2>Datagrunnlag og kilder</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">Historisk, snitt per år til 2025</th>
                  <th scope="col">10 år</th>
                  <th scope="col">20 år</th>
                  <th scope="col">30 år</th>
                </tr>
              </thead>
              <tbody>
                <tr><th scope="row">Prisvekst brukte boliger, hele landet</th><td>4,3 %</td><td>5,3 %</td><td>6,5 %</td></tr>
                <tr><th scope="row">Konsumprisindeksen (KPI)</th><td>3,3 %</td><td>2,6 %</td><td>2,4 %</td></tr>
              </tbody>
            </table>
            <ul>
              {SOURCES.map(([url, title, note]) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noreferrer">{title}</a>. {note}
                </li>
              ))}
            </ul>
            <p>Hentet desember 2026. Historisk utvikling er ingen garanti for fremtiden, og boligprisene varierer mye mellom regioner.</p>
          </div>

          <details className="panel">
            <summary>Slik er det regnet</summary>
            <ul>
              <li>Alle alternativer bruker samme månedsbeløp. Det som ikke går til bolig, spares i aksjefond (ASK).</li>
              <li>Boligutgift er lån (inkl. avdrag) og drift, minus leieinntekt og rentefradrag.</li>
              <li>Rentefradrag {TAX.interestDeduction * 100} %. Gevinst på aksjefond skattlegges med {(TAX.shareGain * 100).toFixed(2)} % etter skjerming (antatt {(TAX.shield * 100).toFixed(1)} %).</li>
              <li>Gevinst ved salg av primærbolig og leie fra utleiedelen er skattefri.</li>
              <li>Formuesskatt med 2027-satser, betales fra fondet. Annen formue er ikke med.</li>
              <li>Kjøpet betales med penger på konto, så skattefritt uttak av innskudd, til slutt gevinst med skatt.</li>
              <li>Penger på konto som ikke går til kjøpet, settes i fondet fra start. Det gjelder også når du leier.</li>
              <li>Tallene er ikke justert for prisvekst. Ikke finansiell rådgivning.</li>
            </ul>
          </details>
        </section>
      </main>
    </>
  )
}
