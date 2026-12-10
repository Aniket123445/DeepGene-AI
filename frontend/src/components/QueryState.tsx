import { IconAlertTriangle } from '@tabler/icons-react'
import type { ReactNode } from 'react'

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="animate-pulse border border-line bg-surface p-6 font-mono text-[12px] text-faint">
      {label}…
    </div>
  )
}

export function ErrorNote({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.'
  return (
    <div role="alert" className="flex items-start gap-2 border border-clay/40 bg-clay-tint p-4 text-[13px] text-ink">
      <IconAlertTriangle size={17} className="mt-0.5 shrink-0 text-clay" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}

/** Render children only once data is available; otherwise show loading/error. */
export function QueryState<T>({
  query,
  children,
  label,
}: {
  query: { data: T | undefined; isLoading: boolean; error: unknown }
  children: (data: T) => ReactNode
  label?: string
}) {
  if (query.isLoading) return <Loading label={label} />
  if (query.error) return <ErrorNote error={query.error} />
  if (query.data === undefined) return null
  return <>{children(query.data)}</>
}
