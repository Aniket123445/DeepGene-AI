import type { MLCEngineInterface } from '@mlc-ai/web-llm'
import type { ChatMessage, ChatProvider, GenerateOptions, LoadProgress } from './types'

/** Default: small enough for most laptops (~1 GB download, cached by the browser after the first visit). */
export const DEFAULT_MODEL = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC'

export class WebLLMProvider implements ChatProvider {
  readonly id: string
  private engine: MLCEngineInterface | null = null
  private worker: Worker | null = null

  constructor(model = DEFAULT_MODEL) {
    this.id = model
  }

  /** True when the model was downloaded before, so loading is quick and needs no internet. */
  async isCached(): Promise<boolean> {
    const { hasModelInCache } = await import('@mlc-ai/web-llm')
    try { return await hasModelInCache(this.id) } catch { return false }
  }

  async load(onProgress?: (p: LoadProgress) => void) {
    if (this.engine) return
    // Ask the browser to keep the ~810 MB model permanently. Without this, site storage is
    // "best effort": the browser may delete it when disk space is low, forcing a re-download.
    // Chrome grants it silently to sites you use; Firefox may show a prompt; failures are harmless.
    void navigator.storage?.persist?.().catch(() => false)
    // Imported on demand: the library is only downloaded when someone opens GeneBot.
    const { CreateWebWorkerMLCEngine } = await import('@mlc-ai/web-llm')
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    this.engine = await CreateWebWorkerMLCEngine(this.worker, this.id, {
      initProgressCallback: (r) => onProgress?.({ progress: r.progress, text: r.text }),
    })
  }

  async *generate(messages: ChatMessage[], options: GenerateOptions = {}) {
    if (!this.engine) throw new Error('Model not loaded')
    const engine = this.engine
    const stream = await engine.chat.completions.create({
      messages,
      stream: true,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 512,
    })
    const stop = () => engine.interruptGenerate()
    options.signal?.addEventListener('abort', stop)
    try {
      for await (const chunk of stream) {
        const piece = chunk.choices[0]?.delta?.content
        if (piece) yield piece
      }
    } finally {
      options.signal?.removeEventListener('abort', stop)
    }
  }

  async unload() {
    await this.engine?.unload()
    this.worker?.terminate()
    this.engine = null
    this.worker = null
  }
}
