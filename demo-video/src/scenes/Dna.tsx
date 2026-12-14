import { useCurrentFrame } from 'remotion'
import { C } from '../theme'

/** A rotating double helix drawn with SVG; base pairs grow in from the centre. */
export function Dna({ width = 1700, height = 420, pairs = 34, build = 60, opacity = 1 }: { width?: number; height?: number; pairs?: number; build?: number; opacity?: number }) {
  const f = useCurrentFrame()
  const phase = f / 22
  const items = Array.from({ length: pairs }, (_, i) => {
    const x = (i + 0.5) * (width / pairs)
    const a = i * 0.42 + phase
    const y1 = height / 2 + Math.sin(a) * height * 0.36
    const y2 = height / 2 - Math.sin(a) * height * 0.36
    const depth = (Math.cos(a) + 1) / 2
    const grow = Math.min(1, Math.max(0, (f - Math.abs(i - pairs / 2) * (build / pairs)) / 18))
    return { x, y1, y2, depth, grow, i }
  })
  return (
    <svg width={width} height={height} style={{ opacity, overflow: 'visible' }}>
      <defs>
        <filter id="glow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      {items.map(({ x, y1, y2, depth, grow, i }) => (
        <g key={i} opacity={grow}>
          <line x1={x} y1={y1} x2={x} y2={y1 + (y2 - y1) * grow} stroke={i % 3 === 0 ? C.clay : C.mint} strokeOpacity={0.18 + depth * 0.35} strokeWidth={3} />
          <circle cx={x} cy={y1} r={4 + depth * 6} fill={C.mint} opacity={0.35 + depth * 0.65} filter="url(#glow)" />
          <circle cx={x} cy={y2} r={4 + (1 - depth) * 6} fill={i % 3 === 0 ? C.clay : C.leaf} opacity={0.35 + (1 - depth) * 0.65} filter="url(#glow)" />
        </g>
      ))}
    </svg>
  )
}

/** The DeepGene logo mark: a 2×2 grid of squares, as on the website. */
export function LogoMark({ size = 64, f = 999 }: { size?: number; f?: number }) {
  const cells = [C.mint, C.leaf, C.leaf, C.mint]
  const s = size / 2 - 4
  return (
    <svg width={size} height={size}>
      {cells.map((c, i) => {
        const p = Math.min(1, Math.max(0, (f - i * 5) / 12))
        return <rect key={i} x={(i % 2) * (s + 8)} y={Math.floor(i / 2) * (s + 8)} width={s} height={s} rx={3} fill={c} opacity={p} transform={`translate(${(1 - p) * 10} 0)`} />
      })}
    </svg>
  )
}
