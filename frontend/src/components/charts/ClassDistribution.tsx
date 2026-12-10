import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { colourOf, ORGAN_COLOURS, titleCase } from '../../lib/cancer'

export function ClassDistribution({ counts }: { counts: Record<string, number> }) {
  const data = Object.entries(counts)
    .map(([name, n]) => ({ name, n }))
    .sort((a, b) => b.n - a.n)
  return (
    <div>
      <div style={{ height: data.length * 19 + 30 }}>
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ left: 8, right: 36, top: 4, bottom: 4 }}>
            <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--faint)' }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={220}
              tick={{ fontSize: 11, fill: 'var(--muted)' }}
              tickFormatter={(n: string) => titleCase(n)}
              axisLine={false}
              tickLine={false}
              interval={0}
            />
            <Tooltip
              cursor={{ fill: 'var(--tint)' }}
              contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', fontSize: 12 }}
              formatter={(v) => [`${v} tumours`, 'Samples']}
              labelFormatter={(l) => titleCase(String(l))}
            />
            <Bar dataKey="n" barSize={11} label={{ position: 'right', fontSize: 10, fill: 'var(--faint)' }}>
              {data.map((d) => (
                <Cell key={d.name} fill={colourOf(d.name)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <OrganLegend />
    </div>
  )
}

export function OrganLegend() {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-muted" aria-label="Organ system colours">
      {Object.entries(ORGAN_COLOURS).map(([name, c]) => (
        <li key={name} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5" style={{ background: c }} aria-hidden="true" />
          {name}
        </li>
      ))}
    </ul>
  )
}
