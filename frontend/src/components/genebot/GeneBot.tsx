import { IconDna2, IconX } from '@tabler/icons-react'
import { lazy, Suspense, useState } from 'react'

// The chat panel (and the AI library behind it) only downloads when someone opens GeneBot.
const GeneBotPanel = lazy(() => import('./GeneBotPanel'))

export function GeneBot() {
  const [open, setOpen] = useState(false)
  return (
    <>
      {open && (
        <Suspense fallback={null}>
          <GeneBotPanel onClose={() => setOpen(false)} />
        </Suspense>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close GeneBot' : 'Chat with GeneBot'}
        aria-expanded={open}
        className={`group fixed bottom-5 right-5 z-50 ${open ? 'hidden sm:flex' : 'flex'} h-14 items-center gap-2 rounded-full bg-forest pl-4 pr-5 text-paper shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl sm:bottom-6 sm:right-6`}
      >
        {open ? <IconX size={22} /> : <IconDna2 size={22} />}
        <span className="text-[14px] font-medium">{open ? 'Close' : 'Ask GeneBot'}</span>
      </button>
    </>
  )
}
