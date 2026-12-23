import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { SCENARIOS } from './model.ts'
import { COLORS, compact, kr, type ScenarioResult } from './presentation.ts'
import type { Uncertainty } from './uncertainty.ts'

const bandKey = (scenario: string) => `${scenario}Band`

function YearTooltip({ active, payload, label }: TooltipContentProps) {
  // Usikkerhetsfeltene vises som intervall under hvert alternativ, ikke som egne rader.
  const lines = payload.filter((entry) => !String(entry.dataKey).endsWith('Band'))
  if (!active || !lines.length) return null
  const ranked = [...lines].sort((a, b) => Number(b.value) - Number(a.value))
  const [best, second] = ranked.map((entry) => Number(entry.value))
  const range = (dataKey: unknown) => {
    const band: [number, number] | undefined = ranked[0].payload[bandKey(String(dataKey))]
    return band && `${compact.format(band[0])} – ${compact.format(band[1])}`
  }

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
                <small>{range(entry.dataKey)}</small>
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

interface Props {
  results: ScenarioResult[]
  years: number
  bands: Uncertainty['bands']
}

export function NetWorthChart({ results, years, bands }: Props) {
  const data = Array.from({ length: years + 1 }, (_, year) => ({
    year,
    ...Object.fromEntries(results.map((r) => [r.scenario, Math.round(r.netWorth[year])])),
    // Feltene beregnes litt etter linjene, så de kan mangle år rett etter at horisonten endres.
    ...Object.fromEntries(results.map((r) => [bandKey(r.scenario), bands[r.scenario]?.[year]])),
  }))

  return (
    <ResponsiveContainer width="100%" height={380}>
      <AreaChart data={data} margin={{ top: 8, right: 16 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="year" tickFormatter={(y) => `${y} år`} tickLine={false} minTickGap={24} stroke="var(--muted)" />
        <YAxis tickFormatter={(v) => compact.format(v)} width={70} tickLine={false} axisLine={false} stroke="var(--muted)" />
        <Tooltip content={YearTooltip} />
        <Legend verticalAlign="top" height={36} />
        {results.map((r) => (
          <Area
            key={bandKey(r.scenario)}
            dataKey={bandKey(r.scenario)}
            stroke={COLORS[r.scenario]}
            strokeOpacity={0.35}
            strokeDasharray="4 4"
            fill={COLORS[r.scenario]}
            fillOpacity={0.12}
            legendType="none"
            activeDot={false}
          />
        ))}
        {results.map((r) => (
          <Area
            key={r.scenario}
            dataKey={r.scenario}
            name={SCENARIOS[r.scenario]}
            stroke={COLORS[r.scenario]}
            fill={COLORS[r.scenario]}
            fillOpacity={0}
            strokeWidth={2.5}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
