import { useLayoutEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router'

type Box = { left: number; width: number }

/**
 * Desktop navigation with two layers behind the links:
 *  - a solid sage pill marking the current page, which slides when the page changes;
 *  - a frosted "glass" pill that follows the cursor from link to link and fades out when
 *    the cursor leaves the bar.
 */
export function NavPills({ items }: { items: { to: string; label: string }[] }) {
  const { pathname } = useLocation()
  const wrap = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<Box | null>(null)
  const [hover, setHover] = useState<Box | null>(null)
  const [lastHover, setLastHover] = useState<Box | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const el = wrap.current?.querySelector<HTMLElement>('a[aria-current="page"]')
      setActive(el ? { left: el.offsetLeft, width: el.offsetWidth } : null)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [pathname])

  const enter = (el: HTMLElement) => {
    const box = { left: el.offsetLeft, width: el.offsetWidth }
    setHover(box)
    setLastHover(box)
  }

  // When the glass pill first appears it starts at the active link, then glides.
  const glass = hover ?? lastHover ?? active

  return (
    <div
      ref={wrap}
      className="relative ml-6 hidden items-center gap-1 md:flex"
      onMouseLeave={() => setHover(null)}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 rounded-lg bg-tint ring-1 ring-sage-soft/70 transition-all duration-300 ease-out"
        style={{ left: active?.left ?? 0, width: active?.width ?? 0, opacity: active ? 1 : 0 }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 rounded-lg border border-sage-soft/80 bg-gradient-to-b from-white/90 to-tint/70 shadow-[0_6px_18px_-6px_rgba(31,74,48,0.35),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md transition-[left,width,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-white/10 dark:bg-white/10"
        style={{
          left: glass?.left ?? 0,
          width: glass?.width ?? 0,
          opacity: hover ? 1 : 0,
          transform: hover ? 'scale(1)' : 'scale(0.92)',
        }}
      />
      {items.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          onMouseEnter={(e) => enter(e.currentTarget)}
          onFocus={(e) => enter(e.currentTarget)}
          onBlur={() => setHover(null)}
          className={({ isActive }) =>
            `relative rounded-lg px-3 py-1.5 text-[13px] transition-colors duration-200 active:scale-95 ${
              isActive ? 'font-medium text-forest' : 'text-muted hover:text-ink'
            }`
          }
        >
          {n.label}
        </NavLink>
      ))}
    </div>
  )
}
