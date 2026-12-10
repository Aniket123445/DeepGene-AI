import { useState } from 'react'
import { titleCase } from '../../lib/cancer'

/**
 * Row-normalised confusion matrix (each row = one true class, sums to 100 %).
 * Diagonal = correct; off-diagonal cells in clay highlight systematic confusions.
 */
export function ConfusionHeatmap({ classes, matrix }: { classes: string[]; matrix: number[][] }) {
  const [hover, setHover] = useState<{ i: number; j: number } | null>(null)
  const rowSums = matrix.map((r) => r.reduce((a, b) => a + b, 0) || 1)
  const abbreviation = (c: string) => c.split(/[\s&-]+/).filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 4)
  const info = hover
    ? `${titleCase(classes[hover.i])} → predicted ${classes[hover.j]}: ${matrix[hover.i][hover.j]} of ${rowSums[hover.i]}`
    : 'Hover a cell to see counts.'

  return (
    <div>
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[620px] gap-px"
          style={{ gridTemplateColumns: `44px repeat(${classes.length}, minmax(0, 1fr))` }}
          role="img"
          aria-label="Confusion matrix of the test set"
          onMouseLeave={() => setHover(null)}
        >
          <span />
          {classes.map((c) => (
            <span key={c} className="text-center font-mono text-[11px] text-faint [writing-mode:vertical-rl] rotate-180 h-12" title={c}>
              {abbreviation(c)}
            </span>
          ))}
          {matrix.map((row, i) => (
            <div key={classes[i]} className="contents">
              <span className="truncate pr-1 text-right font-mono text-[11px] leading-[16px] text-faint" title={classes[i]}>
                {abbreviation(classes[i])}
              </span>
              {row.map((v, j) => {
                const f = v / rowSums[i]
                const bg = i === j ? `color-mix(in srgb, var(--forest) ${Math.round(f * 100)}%, var(--tint))` : v > 0 ? `color-mix(in srgb, var(--clay) ${Math.round(Math.min(1, f * 3) * 100)}%, var(--clay-tint))` : 'var(--surface)'
                return (
                  <span
                    key={j}
                    className="aspect-square min-h-[14px] outline-ink/40 hover:outline"
                    style={{ background: bg }}
                    onMouseEnter={() => setHover({ i, j })}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 font-mono text-[12px] text-muted" aria-live="polite">{info}</p>
    </div>
  )
}
