import { IconMoon, IconSun } from '@tabler/icons-react'
import { useEffect, useState } from 'react'

function initialDark(): boolean {
  const saved = localStorage.getItem('deepgene-theme')
  if (saved) return saved === 'dark'
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

export function ThemeToggle() {
  const [dark, setDark] = useState(initialDark)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('deepgene-theme', dark ? 'dark' : 'light')
  }, [dark])
  return (
    <button
      type="button"
      onClick={() => setDark((d) => !d)}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="grid h-9 w-9 place-items-center rounded-md border border-line-strong text-ink transition hover:bg-tint"
    >
      {dark ? <IconSun size={17} stroke={1.6} /> : <IconMoon size={17} stroke={1.6} />}
    </button>
  )
}
