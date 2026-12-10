/**
 * Expression barcode: one tile per gene, shaded by expression level.
 * Values are binned into 4 steps (pale sage -> forest) using quantiles of the
 * sample itself, so the pattern shows relative expression within one tumour.
 */
const STEPS = ['bg-tint', 'bg-sage-soft', 'bg-sage', 'bg-forest']

export function Barcode({ values, tiles = 96, label }: { values: number[]; tiles?: number; label?: string }) {
  if (values.length === 0) return null
  const stride = Math.max(1, Math.floor(values.length / tiles))
  const picked = Array.from({ length: Math.min(tiles, values.length) }, (_, i) => values[i * stride])
  const sorted = [...picked].sort((a, b) => a - b)
  const q = [0.25, 0.5, 0.75].map((p) => sorted[Math.floor(p * (sorted.length - 1))])
  const step = (v: number) => (v <= q[0] ? 0 : v <= q[1] ? 1 : v <= q[2] ? 2 : 3)
  return (
    <figure>
      <div
        className="grid h-8 gap-px"
        style={{ gridTemplateColumns: `repeat(${picked.length}, minmax(0, 1fr))` }}
        role="img"
        aria-label={label ?? 'Expression barcode'}
      >
        {picked.map((v, i) => (
          <span key={i} className={STEPS[step(v)]} />
        ))}
      </div>
      <figcaption className="mt-1.5 flex justify-between font-mono text-[11px] text-faint">
        <span>lower expression</span>
        {label && <span className="hidden sm:inline">{label}</span>}
        <span>higher</span>
      </figcaption>
    </figure>
  )
}
