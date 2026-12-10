import type { ClassProbability } from '../../api/types'
import { colourOf, titleCase } from '../../lib/cancer'
import { pct } from '../../lib/format'

export function ProbabilityBars({ items }: { items: ClassProbability[] }) {
  return (
    <ol className="space-y-3" aria-label="Predicted probabilities">
      {items.map((p, i) => (
        <li key={p.cancer_type}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className={i === 0 ? 'font-medium' : 'text-muted'}>{titleCase(p.cancer_type)}</span>
            <span className="num text-[12px] text-muted">{pct(p.probability, 1)}</span>
          </div>
          <div className="h-2 bg-tint">
            <div
              className="h-2"
              style={{ width: `${Math.max(p.probability * 100, 0.5)}%`, background: colourOf(p.cancer_type) }}
            />
          </div>
        </li>
      ))}
    </ol>
  )
}
