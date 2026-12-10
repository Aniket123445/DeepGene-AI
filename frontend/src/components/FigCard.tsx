import type { ReactNode } from 'react'

/** "Specimen slide" card: square corners, optional coloured stain edge, FIG. label. */
export function FigCard({
  fig,
  title,
  accent,
  children,
  className = '',
  caption,
}: {
  fig?: string
  title?: ReactNode
  accent?: 'forest' | 'sage' | 'clay'
  children?: ReactNode
  className?: string
  caption?: ReactNode
}) {
  const edge = accent ? { forest: 'border-t-forest', sage: 'border-t-sage', clay: 'border-t-clay' }[accent] : ''
  return (
    <section className={`border border-line bg-surface p-5 ${accent ? `border-t-[3px] ${edge}` : ''} ${className}`}>
      {fig && <div className="label mb-1.5">{fig}</div>}
      {title && <h3 className="mb-3 font-display text-xl leading-tight">{title}</h3>}
      {children}
      {caption && <p className="mt-3 text-[12px] leading-relaxed text-faint">{caption}</p>}
    </section>
  )
}

export function Stat({ fig, value, sub, accent }: { fig: string; value: ReactNode; sub: ReactNode; accent?: 'forest' | 'sage' | 'clay' }) {
  return (
    <FigCard fig={fig} accent={accent}>
      <div className="font-display text-[34px] leading-none tracking-tight">{value}</div>
      <div className="mt-2 text-[12px] text-muted">{sub}</div>
    </FigCard>
  )
}
