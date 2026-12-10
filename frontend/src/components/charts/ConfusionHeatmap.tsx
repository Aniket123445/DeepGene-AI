import { useMemo, useState } from 'react'
import { codeOf, colourOf, organOf, ORGAN_ORDER, titleCase } from '../../lib/cancer'

/**
 * Row-normalised confusion matrix, classes grouped by organ system.
 * Every cell is coloured: empty = pale grid, diagonal = sage→forest (recall),
 * off-diagonal = pale clay→clay (share of that row that went to the wrong class).
 */
const CELL = 18

function cellColour(i: number, j: number, f: number): string {
  if (i === j) return `color-mix(in srgb, var(--forest) ${Math.round(25 + f * 75)}%, var(--tint))`
  if (f === 0) return 'var(--tint)'
  // Any mistake is clearly visible; ≥ 25 % of the row is full clay.
  return `color-mix(in srgb, var(--clay) ${Math.round(30 + Math.min(1, f * 4) * 70)}%, var(--clay-tint))`
}

export function ConfusionHeatmap({ classes, matrix }: { classes: string[]; matrix: number[][] }) {
  const [hover, setHover] = useState<{ i: number; j: number; x: number; y: number } | null>(null)

  // Reorder rows/columns by organ system.
  const { order, m } = useMemo(() => {
    const idx = classes.map((c, k) => ({ c, k }))
    idx.sort((a, b) => {
      const ra = ORGAN_ORDER.indexOf(a.c)
      const rb = ORGAN_ORDER.indexOf(b.c)
      return (ra < 0 ? 999 : ra) - (rb < 0 ? 999 : rb)
    })
    return { order: idx.map((x) => x.c), m: idx.map((r) => idx.map((c) => matrix[r.k][c.k])) }
  }, [classes, matrix])

  const rowSums = m.map((r) => r.reduce((a, b) => a + b, 0) || 1)
  const newGroup = (k: number) => k > 0 && organOf(order[k]) !== organOf(order[k - 1])
  const dim = (i: number, j: number) => hover && hover.i !== i && hover.j !== j

  return (
    <div className="relative" onMouseLeave={() => setHover(null)}>
      <div className="overflow-x-auto pb-2">
        <div
          className="grid w-max gap-[2px]"
          style={{ gridTemplateColumns: `48px repeat(${order.length}, ${CELL}px)` }}
          role="img"
          aria-label="Confusion matrix of the test set, grouped by organ system"
        >
          <span />
          {order.map((c, j) => (
            <span
              key={c}
              title={titleCase(c)}
              className={`h-12 rotate-180 text-center font-mono text-[10px] leading-[18px] transition-colors [writing-mode:vertical-rl] ${hover?.j === j ? 'font-medium text-ink' : 'text-faint'} ${newGroup(j) ? 'ml-[3px]' : ''}`}
            >
              {codeOf(c)}
            </span>
          ))}
          {m.map((row, i) => (
            <div key={order[i]} className={`contents`}>
              <span
                title={titleCase(order[i])}
                className={`flex items-center justify-end gap-1 pr-1.5 font-mono text-[10px] transition-colors ${hover?.i === i ? 'font-medium text-ink' : 'text-faint'} ${newGroup(i) ? 'mt-[3px]' : ''}`}
              >
                <span className="h-1.5 w-1.5" style={{ background: colourOf(order[i]) }} aria-hidden="true" />
                {codeOf(order[i])}
              </span>
              {row.map((v, j) => (
                <span
                  key={j}
                  className={`rounded-[2px] transition-opacity duration-150 hover:ring-2 hover:ring-ink/60 ${newGroup(j) ? 'ml-[3px]' : ''} ${newGroup(i) ? 'mt-[3px]' : ''}`}
                  style={{ height: CELL, background: cellColour(i, j, v / rowSums[i]), opacity: dim(i, j) ? 0.45 : 1 }}
                  onMouseEnter={(e) => {
                    const t = e.currentTarget
                    const sc = t.closest('.overflow-x-auto')?.scrollLeft ?? 0
                    setHover({ i, j, x: t.offsetLeft - sc + CELL / 2, y: t.offsetTop })
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
        {hover && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-10 w-[240px] border border-line bg-surface px-3 py-2 text-[12px] shadow-lg"
            style={{
              // Right of the cell, or left of it near the right edge; below the cell in the top rows.
              left: hover.j > order.length * 0.6 ? hover.x - 252 : hover.x + 14,
              top: hover.i < 6 ? hover.y + CELL + 8 : hover.y - 86,
            }}
          >
            <div className="font-mono text-[11px] text-faint">
              {codeOf(order[hover.i])} → {codeOf(order[hover.j])}
            </div>
            <div className="mt-0.5">
              {titleCase(order[hover.i])}
              {hover.i === hover.j ? ' correctly classified' : <> predicted as <strong>{order[hover.j]}</strong></>}
            </div>
            <div className="num mt-1 text-forest">
              {m[hover.i][hover.j]} of {rowSums[hover.i]} ({((m[hover.i][hover.j] / rowSums[hover.i]) * 100).toFixed(1)}%)
            </div>
          </div>
        )}
      <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3 font-mono text-[11px] text-faint">
        <Scale label="Correct (recall)" from="var(--tint)" to="var(--forest)" />
        <Scale label="Mistakes (share of row)" from="var(--clay-tint)" to="var(--clay)" right="≥25%" />
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-tint" /> none
        </span>
      </div>
    </div>
  )
}

function Scale({ label, from, to, right = '100%' }: { label: string; from: string; to: string; right?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      {label}
      <span>0%</span>
      <span className="h-2.5 w-24 rounded-[2px]" style={{ background: `linear-gradient(90deg, ${from}, ${to})` }} />
      <span>{right}</span>
    </span>
  )
}
