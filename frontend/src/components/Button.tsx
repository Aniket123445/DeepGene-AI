import type { ComponentProps } from 'react'
import { Link } from 'react-router'

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 py-2.5 text-[13px] font-medium transition disabled:cursor-not-allowed disabled:opacity-50'
const variants = {
  primary: 'bg-forest text-on-forest hover:bg-forest-hover',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-tint',
  ghost: 'text-muted hover:text-ink hover:bg-tint',
}
type Variant = keyof typeof variants

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ComponentProps<'button'> & { variant?: Variant }) {
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />
}

export function ButtonLink({
  variant = 'primary',
  className = '',
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${base} ${variants[variant]} ${className}`} {...props} />
}
