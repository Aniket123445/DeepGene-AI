import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)

window.scrollTo = () => {}

// Serve the real exported model files (public/model) to fetch() in tests.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { vi } from 'vitest'

const realFetch = globalThis.fetch
vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input)
  const m = url.match(/model\/(meta\.json|weights\.bin)$/)
  if (!m) return realFetch(input, init)
  const bytes = readFileSync(resolve(__dirname, '../../public/model', m[1]))
  return new Response(bytes)
})
