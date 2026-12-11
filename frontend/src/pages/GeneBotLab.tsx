import { useRef, useState } from 'react'
import { checkWebGPU, type GpuSupport } from '../genebot/llm/support'
import { DEFAULT_MODEL, WebLLMProvider } from '../genebot/llm/webllm'

// ?model=<WebLLM model id> tries another model, e.g. Qwen2.5-0.5B-Instruct-q4f16_1-MLC.
const MODEL = new URLSearchParams(location.search).get('model') ?? DEFAULT_MODEL

/** Development-only page (G1): checks that the in-browser LLM loads and answers. */
export default function GeneBotLab() {
  const provider = useRef<WebLLMProvider | null>(null)
  const [gpu, setGpu] = useState<GpuSupport | null>(null)
  const [status, setStatus] = useState('Not loaded')
  const [question, setQuestion] = useState('In two sentences, what is gene expression?')
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const load = async () => {
    setBusy(true)
    const support = await checkWebGPU()
    setGpu(support)
    if (!support.ok) { setStatus('Quick mode only: ' + support.reason); setBusy(false); return }
    const started = performance.now()
    provider.current = new WebLLMProvider(MODEL)
    try {
      await provider.current.load((p) => setStatus(`${Math.round(p.progress * 100)}% · ${p.text}`))
      setLoaded(true)
      setStatus(`Loaded ${MODEL} in ${((performance.now() - started) / 1000).toFixed(1)} s`)
    } catch (e) {
      setStatus('Failed: ' + (e as Error).message)
    }
    setBusy(false)
  }

  const ask = async () => {
    if (!provider.current) return
    setBusy(true)
    setAnswer('')
    const started = performance.now()
    let tokens = 0
    for await (const piece of provider.current.generate([
      { role: 'system', content: 'You are a careful science tutor. Be brief and accurate.' },
      { role: 'user', content: question },
    ])) { tokens++; setAnswer((a) => a + piece) }
    setStatus((s) => s.split(' · answered')[0] + ` · answered ${tokens} pieces in ${((performance.now() - started) / 1000).toFixed(1)} s`)
    setBusy(false)
  }

  return (
    <section className="mx-auto max-w-3xl space-y-4 px-6 py-12">
      <h1 className="font-display text-3xl text-ink">GeneBot lab (dev only)</h1>
      <p className="text-muted">WebGPU: {gpu === null ? 'not checked' : gpu.ok ? `yes (f16: ${gpu.shaderF16})` : 'no'}</p>
      <p data-testid="status" className="font-mono text-sm text-ink">{status}</p>
      <button className="rounded-full bg-forest px-4 py-2 text-paper disabled:opacity-50" disabled={busy || loaded} onClick={load}>Load model</button>
      <textarea className="w-full rounded border border-line bg-surface p-3 text-ink" rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} />
      <button className="rounded-full bg-forest px-4 py-2 text-paper disabled:opacity-50" disabled={busy || !loaded} onClick={ask}>Ask</button>
      <pre data-testid="answer" className="whitespace-pre-wrap rounded border border-line bg-surface p-4 text-ink">{answer}</pre>
    </section>
  )
}
