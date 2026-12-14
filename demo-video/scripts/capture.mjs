// Captures real screens of the live DeepGene AI site for the video (no mock-ups).
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SITE = process.env.SITE ?? 'https://deep-gene-ai.vercel.app'
const OUT = fileURLToPath(new URL('../public/screens/', import.meta.url))
// A visible browser with WebGPU, so GeneBot runs its real AI model (cached in .browser-profile after the first run).
const ctx = await chromium.launchPersistentContext(fileURLToPath(new URL('../.browser-profile', import.meta.url)), {
  headless: false, viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan'],
})
const page = ctx.pages()[0] ?? await ctx.newPage()
const shot = async (name, opts = {}) => { await page.waitForTimeout(1200); await page.screenshot({ path: OUT + name + '.png', ...opts }); console.log('saved', name) }
const go = async (path) => { await page.goto(SITE + path, { waitUntil: 'networkidle' }); await page.addStyleTag({ content: 'button[aria-label="Chat with GeneBot"]{display:none!important}' }) }

const ONLY_BOT = !!process.env.ONLY_BOT
if (!ONLY_BOT) {
await go('/'); await shot('landing')
await go('/dashboard'); await shot('dashboard'); await shot('dashboard-full', { fullPage: true })
await go('/dataset'); await shot('dataset')
await go('/performance'); await shot('performance'); await shot('performance-full', { fullPage: true })

await go('/classify'); await shot('classify-empty')
const value = await page.$eval('#example', (s) => [...s.options].find((o) => /prostate/i.test(o.text))?.value)
await page.selectOption('#example', value); await shot('classify-selected')
await page.getByRole('button', { name: 'Classify →', exact: true }).click()
await page.getByText('Genes that drove this prediction').waitFor({ timeout: 180000 })
await page.getByText('Step 2 · prediction', { exact: false }).scrollIntoViewIfNeeded()
await page.waitForTimeout(4000); await shot('classify-result'); await shot('classify-full', { fullPage: true })

await go('/explain'); await shot('explain'); await shot('explain-full', { fullPage: true })

}
// GeneBot: real replies, recorded in the browser's quick mode (no GPU in headless Chromium).
await go('/')
await page.evaluate(() => document.querySelectorAll('style').forEach((s) => s.textContent.includes('Chat with GeneBot') && s.remove()))
await page.getByRole('button', { name: 'Chat with GeneBot' }).click()
const panel = page.locator('[role="dialog"], aside, section').filter({ has: page.getByPlaceholder(/Ask about genes/) }).last()
const ask = async (q, name) => {
  const box = page.getByPlaceholder(/Ask about genes/)
  await box.fill(q); await box.press('Enter')
  await page.waitForTimeout(1500)
  await page.getByText('Online · runs on your device').waitFor({ timeout: 240000 })
  await page.waitForTimeout(1500)
  await panel.screenshot({ path: OUT + name + '.png' }); console.log('saved', name)
}
// Wait for the AI model to finish loading (first run downloads about 1 GB, then it is cached).
await page.getByText('Online · runs on your device').waitFor({ timeout: 1500000 })
await page.waitForTimeout(1500); await panel.screenshot({ path: OUT + 'bot-0.png' })
const qs = [['How accurate is DeepGene AI?', 'bot-1'], ['What is gene expression?', 'bot-2'], ['Which genes matter most for prostate cancer?', 'bot-3']]
for (const [q, n] of qs) { await page.getByRole('button', { name: /clear|delete|trash/i }).first().click().catch(() => {}); await ask(q, n) }
writeFileSync(OUT + 'bot-text.json', JSON.stringify(await page.evaluate(() => document.body.innerText.slice(-4000))))
await ctx.close()
