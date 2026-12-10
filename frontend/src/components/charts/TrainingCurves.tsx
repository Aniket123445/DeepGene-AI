import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export function TrainingCurves({ history, metric }: { history: Record<string, number[]>; metric: 'loss' | 'accuracy' }) {
  const train = history[metric] ?? []
  const val = history[`val_${metric}`] ?? []
  const data = train.map((t, i) => ({ epoch: i + 1, train: t, validation: val[i] }))
  return (
    <div className="h-56">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ left: -12, right: 8, top: 8 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="epoch" tick={{ fontSize: 11, fill: 'var(--faint)' }} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: 'var(--faint)' }} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
          <Tooltip
            contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', fontSize: 12 }}
            formatter={(v) => Number(v).toFixed(4)}
            labelFormatter={(l) => `epoch ${l}`}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="train" stroke="var(--sage)" dot={false} strokeWidth={2} />
          <Line type="monotone" dataKey="validation" stroke="var(--forest)" dot={false} strokeWidth={2} strokeDasharray="5 3" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
