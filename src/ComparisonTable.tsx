import { SCENARIOS, type Scenario } from './model.ts'
import { COLORS, kr, percent, type ScenarioResult } from './presentation.ts'

type Row = [label: string, value: (r: ScenarioResult) => number, className?: string, format?: (value: number) => string]

interface Props {
  results: ScenarioResult[]
  hidden: Scenario[]
  onToggle: (scenario: Scenario) => void
  years: number
  confidence: number
  bestFinal: number | undefined
}

export function ComparisonTable({ results, hidden, onToggle, years, confidence, bestFinal }: Props) {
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
      title: `Etter ${years} år`,
      rows: [
        ['Fond etter skatt', (r) => r.finalFund],
        ['Bolig etter salg og restgjeld', (r) => r.finalHome],
        ['Netto formue', (r) => r.final, 'total'],
        ['Mot beste alternativ', (r) => r.final - (bestFinal ?? r.final)],
      ],
    },
    {
      title: `Usikkerhet (${confidence} % av simuleringene)`,
      rows: [
        ['Lavt utfall', (r) => r.low],
        ['Høyt utfall', (r) => r.high],
        ['Sjanse for å ende best', (r) => r.winShare, '', (v) => percent.format(v)],
      ],
    },
  ]

  return (
    <table>
      <thead>
        <tr>
          <td />
          {results.map(({ scenario }) => (
            <th key={scenario} scope="col" style={{ borderColor: COLORS[scenario] }}>
              <label>
                <input
                  type="checkbox"
                  style={{ accentColor: COLORS[scenario] }}
                  checked={!hidden.includes(scenario)}
                  onChange={() => onToggle(scenario)}
                />
                {SCENARIOS[scenario]}
              </label>
            </th>
          ))}
        </tr>
      </thead>
      {sections.map((section) => (
        <tbody key={section.title}>
          <tr>
            <th colSpan={results.length + 1} scope="colgroup">{section.title}</th>
          </tr>
          {section.rows.map(([label, value, className, format = kr]) => (
            <tr key={label} className={className}>
              <th scope="row">{label}</th>
              {results.map((r) => (
                <td key={r.scenario} className={hidden.includes(r.scenario) ? 'off' : value(r) < 0 ? 'negative' : ''}>
                  {format(value(r))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  )
}
