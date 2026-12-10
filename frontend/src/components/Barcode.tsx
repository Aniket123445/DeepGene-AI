import { useState } from 'react'

/**
 * Expression barcode: one tile per gene, shaded by expression level.
 * Values are binned into 4 steps (pale sage -> forest) using quantiles of the
 * sample itself, so the pattern shows relative expression within one tumour.
 *
 * `animate` adds a left-to-right "sequencing" reveal and a scanning line; colours
 * cross-fade when the data changes, so switching tumours morphs the barcode.
 * Hovering a tile shows the real gene and its value.
 */
const STEPS = ['var(--tint)', 'var(--sage-soft)', 'var(--sage)', 'var(--forest)']

export function Barcode({
  values,
  genes,
  tiles = 96,
  label,
  animate = false,
  height = 32,
}: {
  values: number[]
  genes?: string[]
  tiles?: number
  label?: string
  animate?: boolean
  height?: number
}) {
  const [hover, setHover] = useState<number | null>(null)
  if (values.length === 0) return null
  const stride = Math.max(1, Math.floor(values.length / tiles))
  const n = Math.min(tiles, values.length)
  const picked = Array.from({ length: n }, (_, i) => values[i * stride])
  const sorted = [...picked].sort((a, b) => a - b)
  const q = [0.25, 0.5, 0.75].map((p) => sorted[Math.floor(p * (sorted.length - 1))])
  const step = (v: number) => (v <= q[0] ? 0 : v <= q[1] ? 1 : v <= q[2] ? 2 : 3)

  return (
    <figure>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <div
          className="grid gap-px"
          style={{ height, gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
          role="img"
          aria-label={label ?? 'Expression barcode'}
        >
          {picked.map((v, i) => (
            <span
              key={i}
              className={`origin-bottom transition-[background-color,transform] duration-700 ease-out hover:scale-y-110 ${animate ? 'barcode-tile' : ''}`}
              style={{
                background: STEPS[step(v)],
                animationDelay: animate ? `${(i / n) * 900}ms` : undefined,
                transitionDelay: animate ? `${(i / n) * 300}ms` : undefined,
              }}
              onMouseEnter={() => setHover(i)}
            />
          ))}
        </div>
        {animate && <span className="barcode-scan" aria-hidden="true" />}
        {hover !== null && genes && (
          <span
            className="pointer-events-none absolute -top-8 z-10 -translate-x-1/2 whitespace-nowrap border border-line bg-surface px-2 py-1 font-mono text-[11px] shadow-md"
            style={{ left: `${((hover + 0.5) / n) * 100}%` }}
          >
            {genes[hover * stride]} · {picked[hover].toFixed(2)}
          </span>
        )}
      </div>
      <figcaption className="mt-1.5 flex justify-between font-mono text-[11px] text-faint">
        <span>lower expression</span>
        {label && <span className="hidden sm:inline">{label}</span>}
        <span>higher</span>
      </figcaption>
    </figure>
  )
}
