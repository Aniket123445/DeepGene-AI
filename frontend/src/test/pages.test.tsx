import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from '../App'
import perf from '../fixtures/model_performance.json'

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}><App /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('pages render real recorded data', () => {
  it('landing shows the real test accuracy', async () => {
    renderAt('/')
    const acc = `${(perf.test_set.mlp.accuracy * 100).toFixed(1)}%`
    expect(await screen.findByText(acc)).toBeInTheDocument()
    expect(screen.getAllByText(/not a diagnos/i).length).toBeGreaterThan(0)
  })

  it.each(['/dashboard', '/dataset', '/analytics', '/performance', '/explain', '/methodology'])('%s renders', async (path) => {
    renderAt(path)
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('performance states the difference is not significant', async () => {
    renderAt('/performance')
    expect(await screen.findByText(/not significantly better/i)).toBeInTheDocument()
  })

  it('classify runs a recorded prediction and explanation', async () => {
    renderAt('/classify')
    const select = await screen.findByLabelText(/test-set tumour/i)
    await userEvent.selectOptions(select, 'TCGA-V4-A9ED-01')
    const button = screen.getByRole('button', { name: /classify/i })
    await screen.findByText(/genes · id/i)
    await userEvent.click(button)
    expect(await screen.findByText(/% confidence/i)).toBeInTheDocument()
    expect(await screen.findByText(/genes that drove/i)).toBeInTheDocument()
  })

  it('navigating between pages highlights the active link', async () => {
    renderAt('/dashboard')
    await screen.findByRole('heading', { level: 1 })
    await userEvent.click(screen.getByRole('link', { name: 'Dataset' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Dataset' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dataset' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  })

  it('unknown routes show 404', async () => {
    renderAt('/nope')
    expect(await screen.findByText(/page not found/i)).toBeInTheDocument()
  })
})
