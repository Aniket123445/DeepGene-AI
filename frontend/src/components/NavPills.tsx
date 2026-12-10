import { useLayoutEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router'

/**
 * Desktop navigation. A sage "pill" sits behind the active link and glides to the
 * new link when the route changes; hovering a link shows a fainter pill.
 */
export function NavPills({ items }: { items: { to: string; label: string }[] }) {
  const { pathname } = useLocation()
  const wrap = useRef<HTMLDivElement>(null)
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const el = wrap.current?.querySelector<HTMLElement>('a[aria-current="page"]')
      setPill(el ? { left: el.offsetLeft, width: el.offsetWidth } : null)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [pathname])

  return (
    <div ref={wrap} className="relative ml-6 hidden items-center gap-1 md:flex">
      <span
        aria-hidden="true"
        className="absolute inset-y-0 rounded-md bg-tint ring-1 ring-sage-soft/60 transition-all duration-300 ease-out"
        style={{ left: pill?.left ?? 0, width: pill?.width ?? 0, opacity: pill ? 1 : 0 }}
      />
      {items.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          className={({ isActive }) =>
            `relative rounded-md px-2.5 py-1.5 font-mono text-[12px] transition-colors duration-200 ${
              isActive ? 'font-medium text-forest' : 'text-faint hover:bg-tint/50 hover:text-ink'
            }`
          }
        >
          /{n.label}
        </NavLink>
      ))}
    </div>
  )
}
