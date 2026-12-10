import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export function Calibration({ bins }: { bins: { confidence: number; accuracy: number; n: number }[] }) {
  const data = bins.map((b) => ({ confidence: b.confidence, accuracy: b.accuracy, perfect: b.confidence, n: b.n }))
  return (
    <div className="h-56">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ left: -12, right: 8, top: 8 }}>
          <CartesianGrid stroke="var(--line)" />
          <XAxis dataKey="confidence" type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: 'var(--faint)' }} tickFormatter={(v: number) => v.toFixed(1)} />
          <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: 'var(--faint)' }} tickFormatter={(v: number) => v.toFixed(1)} />
          <Tooltip
            contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', fontSize: 12 }}
            formatter={(v, name) => [Number(v).toFixed(3), name === 'perfect' ? 'perfect calibration' : 'observed accuracy']}
            labelFormatter={(l) => `confidence ≈ ${Number(l).toFixed(2)}`}
          />
          <Line dataKey="perfect" stroke="var(--line-strong)" strokeDasharray="4 4" dot={false} />
          <Line dataKey="accuracy" stroke="var(--forest)" strokeWidth={2} dot={{ r: 3, fill: 'var(--forest)' }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
