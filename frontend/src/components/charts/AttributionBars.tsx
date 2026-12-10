import type { GeneAttribution } from '../../api/types'

/**
 * Diverging bars: genes that SUPPORT the predicted class extend right (forest),
 * genes that OPPOSE it extend left (clay). Bar length = |attribution|.
 */
export function AttributionBars({ genes }: { genes: GeneAttribution[] }) {
  const max = Math.max(...genes.map((g) => Math.abs(g.attribution)), 1e-9)
  return (
    <div>
      <div className="mb-2 grid grid-cols-[1fr_auto_1fr] font-mono text-[11px] text-faint">
        <span>← opposes</span>
        <span />
        <span className="text-right">supports →</span>
      </div>
      <ul className="space-y-1.5" aria-label="Gene attributions">
        {genes.map((g) => {
          const w = `${(Math.abs(g.attribution) / max) * 100}%`
          const supports = g.attribution > 0
          return (
            <li key={g.gene} className="grid grid-cols-[1fr_88px_1fr] items-center gap-2">
              <div className="flex justify-end">
                {!supports && <div className="h-3 bg-clay" style={{ width: w }} />}
              </div>
              <div className="text-center font-mono text-[12px]" title={`attribution ${g.attribution.toExponential(2)}`}>
                {g.gene}
              </div>
              <div>{supports && <div className="h-3 bg-forest" style={{ width: w }} />}</div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
