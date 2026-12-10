import { IconMinus, IconPlus, IconZoomIn, IconZoomReset } from '@tabler/icons-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Bar, BarChart, Brush, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { colourOf, ORGAN_COLOURS, organOf, type OrganSystem, titleCase } from '../../lib/cancer'

/**
 * Tumours per cancer type, with zoom:
 *  - drag the handles of the range bar (right) to focus on some classes;
 *  - quick presets (largest / mid / smallest classes);
 *  - click organ systems in the legend to show only those.
 * The x-axis rescales to the visible bars, so small classes become readable.
 */
const PRESETS = [
  { label: 'All', from: 0, to: Infinity },
  { label: 'Largest 10', from: 0, to: 9 },
  { label: 'Middle', from: 10, to: 22 },
  { label: 'Smallest 10', from: -10, to: Infinity },
]

export function ClassDistribution({ counts }: { counts: Record<string, number> }) {
  const [organs, setOrgans] = useState<Set<OrganSystem>>(new Set())
  const all = useMemo(
    () => Object.entries(counts).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n),
    [counts],
  )
  const data = organs.size ? all.filter((d) => organs.has(organOf(d.name))) : all
  const [range, setRange] = useState<{ start: number; end: number } | null>(null)
  const start = Math.min(range?.start ?? 0, Math.max(0, data.length - 1))
  const end = Math.min(range?.end ?? data.length - 1, data.length - 1)
  const visible = data.slice(start, end + 1)
  const zoomed = start > 0 || end < data.length - 1 || organs.size > 0
  const max = Math.max(...visible.map((d) => d.n), 1)

  /**
   * Zoom the visible window by `factor` (<1 = in, >1 = out). `at` (0 = top, 1 = bottom of
   * the chart) is the point that stays under the cursor; the default is the centre.
   */
  const zoomBy = (factor: number, at = 0.5) => {
    const n = data.length
    const size = end - start + 1
    const newSize = Math.max(3, Math.min(n, Math.round(size * factor)))
    if (newSize === size) return
    const focus = start + at * (size - 1)
    let s = Math.round(focus - at * (newSize - 1))
    s = Math.max(0, Math.min(s, n - newSize))
    setRange({ start: s, end: s + newSize - 1 })
  }
  const canZoomIn = end - start + 1 > 3
  const canZoomOut = end - start + 1 < data.length

  // Ctrl/⌘ + scroll, or a trackpad pinch (browsers send it as ctrl + wheel), zooms around
  // the bar under the cursor. A plain scroll still scrolls the page.
  const zoomRef = useRef(zoomBy)
  useEffect(() => {
    zoomRef.current = zoomBy
  })
  const chartBox = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = chartBox.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const at = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
      zoomRef.current(e.deltaY < 0 ? 0.8 : 1.25, at)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const preset = (from: number, to: number) => {
    const s = from < 0 ? Math.max(0, data.length + from) : Math.min(from, data.length - 1)
    setRange({ start: s, end: Math.min(to, data.length - 1) })
  }
  const toggleOrgan = (o: OrganSystem) => {
    setOrgans((prev) => {
      const next = new Set(prev)
      if (next.has(o)) next.delete(o)
      else next.add(o)
      return next
    })
    setRange(null)
  }
  const reset = () => {
    setOrgans(new Set())
    setRange(null)
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="label mr-1 inline-flex items-center gap-1">
          <IconZoomIn size={14} aria-hidden="true" /> Zoom
        </span>
        <div className="mr-2 inline-flex overflow-hidden rounded-md border border-line-strong" role="group" aria-label="Zoom">
          <button
            type="button"
            onClick={() => zoomBy(0.7)}
            disabled={!canZoomIn}
            aria-label="Zoom in"
            title="Zoom in"
            className="grid h-8 w-8 place-items-center bg-paper text-ink transition hover:bg-tint disabled:opacity-35"
          >
            <IconPlus size={15} />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1 / 0.7)}
            disabled={!canZoomOut}
            aria-label="Zoom out"
            title="Zoom out"
            className="grid h-8 w-8 place-items-center border-l border-line-strong bg-paper text-ink transition hover:bg-tint disabled:opacity-35"
          >
            <IconMinus size={15} />
          </button>
        </div>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => preset(p.from, p.to)}
            className="rounded-md border border-line-strong bg-paper px-2.5 py-1 text-[12px] text-muted transition hover:bg-tint hover:text-ink"
          >
            {p.label}
          </button>
        ))}
        {zoomed && (
          <button
            type="button"
            onClick={reset}
            className="ml-auto inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] text-forest transition hover:bg-tint"
          >
            <IconZoomReset size={14} aria-hidden="true" /> Reset zoom
          </button>
        )}
      </div>

        <div ref={chartBox} style={{ height: visible.length * 26 + 40 }}>
          <ResponsiveContainer>
            <BarChart data={visible} layout="vertical" margin={{ left: 8, right: 44, top: 4, bottom: 4 }}>
              <XAxis
                type="number"
                domain={[0, Math.ceil(max * 1.08)]}
                tick={{ fontSize: 11, fill: 'var(--faint)' }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={250}
                tick={{ fontSize: 12, fill: 'var(--muted)' }}
                tickFormatter={(n: string) => {
                  const t = titleCase(n)
                  return t.length > 36 ? t.slice(0, 34) + '…' : t
                }}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <Tooltip
                cursor={{ fill: 'var(--tint)' }}
                contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', fontSize: 12 }}
                formatter={(v) => [`${v} tumours`, 'Samples']}
                labelFormatter={(l) => `${titleCase(String(l))} · ${organOf(String(l))}`}
              />
              <Bar
                dataKey="n"
                barSize={14}
                radius={[0, 2, 2, 0]}
                isAnimationActive
                animationDuration={450}
                label={{ position: 'right', fontSize: 11, fill: 'var(--faint)' }}
              >
                {visible.map((d) => (
                  <Cell key={d.name} fill={colourOf(d.name)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

      {/* Range selector: every class as a mini bar; drag the handles to zoom in. */}
      <div className="mt-4 border-t border-line pt-3">
        <div className="label mb-1">Drag the handles to zoom into a range of classes</div>
        <div className="h-[70px]">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 0, right: 4, bottom: 0, left: 4 }}>
              <Bar dataKey="n" isAnimationActive={false}>
                {data.map((d) => (
                  <Cell key={d.name} fill={colourOf(d.name)} />
                ))}
              </Bar>
              <Brush
                dataKey="name"
                height={26}
                stroke="var(--forest)"
                fill="var(--surface)"
                travellerWidth={10}
                startIndex={start}
                endIndex={end}
                tickFormatter={(n: string) => titleCase(n).split(' ')[0]}
                onChange={(r) => {
                  if (r.startIndex !== undefined && r.endIndex !== undefined) setRange({ start: r.startIndex, end: r.endIndex })
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <p className="mt-2 font-mono text-[11px] text-faint">
        Showing {visible.length} of {all.length} cancer types
        {zoomed ? ' · axis rescaled to the visible bars' : ''} · tip: Ctrl/⌘ + scroll or pinch on the chart to zoom
      </p>
      <OrganLegend active={organs} onToggle={toggleOrgan} />
    </div>
  )
}

export function OrganLegend({ active, onToggle }: { active?: Set<OrganSystem>; onToggle?: (o: OrganSystem) => void }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-2 gap-y-1.5 text-[12px] text-muted" aria-label="Organ system colours">
      {(Object.entries(ORGAN_COLOURS) as [OrganSystem, string][]).map(([name, c]) => {
        const on = !active?.size || active.has(name)
        const inner = (
          <>
            <span className="h-2.5 w-2.5" style={{ background: c }} aria-hidden="true" />
            {name}
          </>
        )
        return (
          <li key={name}>
            {onToggle ? (
              <button
                type="button"
                aria-pressed={!!active?.has(name)}
                onClick={() => onToggle(name)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition hover:bg-tint ${on ? '' : 'opacity-40'} ${active?.has(name) ? 'bg-tint text-ink ring-1 ring-sage-soft' : ''}`}
              >
                {inner}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2 py-1">{inner}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
