import { IconMenu2, IconX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { API_MODE } from '../api/client'
import { useHealth } from '../api/hooks'
import { ButtonLink } from './Button'
import { GeneBot } from './genebot/GeneBot'
import { Logo } from './Logo'
import { NavPills } from './NavPills'
import { ThemeToggle } from './ThemeToggle'

const NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/dataset', label: 'Dataset' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/performance', label: 'Performance' },
  { to: '/explain', label: 'Explain' },
  { to: '/methodology', label: 'Method' },
]

function ApiStatus() {
  const { data, isError } = useHealth()
  const ok = data?.status === 'ok'
  const text = API_MODE === 'browser' ? 'model in browser' : isError ? 'model waking up' : ok ? 'model online' : 'connecting'
  const colour = API_MODE === 'browser' ? 'bg-sage' : ok ? 'bg-sage' : isError ? 'bg-clay animate-pulse' : 'bg-line-strong animate-pulse'
  return (
    <span className="hidden items-center gap-1.5 whitespace-nowrap font-mono text-[11px] text-faint lg:inline-flex" title={API_MODE === 'browser' ? 'The trained network runs in this page; reports are recorded from the real API' : isError ? 'Free hosting sleeps when idle; reports show recorded results until it is awake (about a minute).' : undefined}>
      <span className={`h-1.5 w-1.5 rounded-full ${colour}`} aria-hidden="true" />
      {text}
    </span>
  )
}

export function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  // New page starts at the top.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-2 py-1.5 text-[14px] transition-colors ${isActive ? 'bg-tint text-forest' : 'text-faint hover:text-ink'}`

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-surface focus:p-2">
        Skip to content
      </a>
      <div className="sticky top-0 z-30 px-4 pt-4 sm:px-6">
        <nav className="mx-auto flex max-w-6xl items-center gap-4 rounded-xl border border-line bg-surface/90 px-4 py-2.5 backdrop-blur" aria-label="Main">
          <NavLink to="/" aria-label="DeepGene home">
            <Logo />
          </NavLink>
          <NavPills items={NAV} />
          <div className="ml-auto flex items-center gap-2">
            <ApiStatus />
            <ThemeToggle />
            <ButtonLink to="/classify" className={`hidden sm:inline-flex ${pathname === '/classify' ? 'ring-2 ring-sage-soft ring-offset-2 ring-offset-surface' : ''}`}>
              Classify a sample →
            </ButtonLink>
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-md border border-line-strong md:hidden"
              onClick={() => setOpen((o) => !o)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
            >
              {open ? <IconX size={17} /> : <IconMenu2 size={17} />}
            </button>
          </div>
        </nav>
        {open && (
          <div className="mx-auto mt-2 flex max-w-6xl flex-col gap-3 rounded-xl border border-line bg-surface p-4 md:hidden">
            {[{ to: '/classify', label: 'Classify' }, ...NAV].map((n) => (
              <NavLink key={n.to} to={n.to} className={link} onClick={() => setOpen(false)}>
                {n.label}
              </NavLink>
            ))}
          </div>
        )}
      </div>
      <main id="main" key={pathname} className="page-enter mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-[12px] text-faint sm:flex-row sm:items-center sm:px-6">
          <Logo />
          <span className="sm:ml-4">
            Educational research project. Not a medical device and not a diagnostic tool.
          </span>
          <span className="sm:ml-auto font-mono">Data: TCGA via UCSC Xena</span>
        </div>
      </footer>
      <GeneBot />
    </div>
  )
}
