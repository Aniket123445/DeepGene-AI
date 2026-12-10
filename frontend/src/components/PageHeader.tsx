import type { ReactNode } from 'react'

export function PageHeader({
  eyebrow,
  title,
  emphasis,
  children,
}: {
  eyebrow: string
  title: string
  emphasis?: string
  children?: ReactNode
}) {
  return (
    <header className="mb-10 max-w-3xl">
      <div className="label mb-3 !text-sage">{eyebrow}</div>
      <h1 className="font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">
        {title} {emphasis && <em className="text-sage">{emphasis}</em>}
      </h1>
      {children && <p className="mt-4 text-[15px] leading-relaxed text-muted">{children}</p>}
    </header>
  )
}
