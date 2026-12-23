import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { SCENARIOS } from './model.ts'
import { COLORS, compact, kr, type ScenarioResult } from './presentation.ts'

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

export function NetWorthChart({ results, years }: { results: ScenarioResult[]; years: number }) {
  const data = Array.from({ length: years + 1 }, (_, year) => ({
    year,
    ...Object.fromEntries(results.map((r) => [r.scenario, Math.round(r.netWorth[year])])),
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
  )
}
