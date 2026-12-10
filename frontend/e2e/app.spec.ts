import { expect, test } from '@playwright/test'

const API = 'http://localhost:4173/api/v1'

test('API is healthy through the frontend proxy', async ({ request }) => {
  const res = await request.get(`${API}/health`)
  expect(res.ok()).toBeTruthy()
  expect((await res.json()).status).toBe('ok')
})

test('navbar shows the model is online', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(page.getByText('model online')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('signature')
})

test('every page loads without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const path of ['/', '/dashboard', '/dataset', '/analytics', '/performance', '/explain', '/methodology', '/classify']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

test('classify a held-out prostate tumour with the live model', async ({ page }) => {
  await page.goto('/classify')
  await page.getByLabel(/test-set tumour/i).selectOption({ label: 'Prostate adenocarcinoma' })
  await expect(page.getByText(/genes · id/)).toBeVisible()
  await page.getByRole('button', { name: 'Classify →' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Prostate adenocarcinoma' })).toBeVisible()
  await expect(page.getByText(/— correct/)).toBeVisible()
  // Integrated Gradients takes longer than prediction.
  await expect(page.getByText('Genes that drove this prediction')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('list', { name: 'Gene attributions' }).getByRole('listitem')).toHaveCount(15)
})

test('CSV batch upload classifies real examples', async ({ page, request }) => {
  // Build a CSV from two real held-out tumours served by the API.
  const examples = (await (await request.get(`${API}/examples`)).json()) as { id: string; true_label: string }[]
  const picked = examples.filter((e) => ['thyroid carcinoma', 'liver hepatocellular carcinoma'].includes(e.true_label))
  const rows = await Promise.all(picked.map(async (e) => (await request.get(`${API}/examples/${e.id}`)).json()))
  const genes = Object.keys(rows[0].expression)
  const csv = ['sample_id,' + genes.join(','), ...rows.map((r) => r.id + ',' + genes.map((g) => r.expression[g] ?? '').join(','))].join('\n')

  await page.goto('/classify')
  await page.getByLabel('CSV file').setInputFiles({ name: 'samples.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await page.getByRole('button', { name: 'Classify file →' }).click()
  const table = page.getByRole('table', { name: 'Batch results' })
  await expect(table.getByRole('row')).toHaveCount(3)
  await expect(table).toContainText('Thyroid carcinoma')
  await expect(table).toContainText('Liver hepatocellular carcinoma')
})

test('invalid CSV shows a readable error', async ({ page }) => {
  await page.goto('/classify')
  await page.getByLabel('CSV file').setInputFiles({ name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from('') })
  await page.getByRole('button', { name: 'Classify file →' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
})

test('dark mode toggles and persists', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
})
