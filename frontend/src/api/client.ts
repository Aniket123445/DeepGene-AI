/**
 * API client with two modes:
 *
 *  - "browser" (default, used on GitHub Pages): the trained network runs in the page
 *    (src/model/engine.ts, weights exported from the real Keras model). Reports
 *    (dataset, metrics, global explanations) are JSON recorded from the real API.
 *  - "live": every request goes to the FastAPI backend (VITE_API_BASE, default same
 *    origin, proxied to localhost:8000 in development). Used by the end-to-end tests.
 */
import { explainSample, loadModel, MAX_UPLOAD_BYTES, ModelError, nextFrame, parseCsv, predictSample } from '../model/engine'
import type {
  ApiErrorBody,
  DatasetInfo,
  Example,
  ExampleSummary,
  Explanation,
  GeneList,
  GlobalExplanation,
  Health,
  ModelInfo,
  Performance,
  Prediction,
} from './types'

export const API_MODE: 'browser' | 'live' = import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'browser'
const API_BASE = (import.meta.env.VITE_API_BASE ?? '') + '/api/v1'

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

// ---------------------------------------------------------------- fixtures mode
const fixtureFiles = import.meta.glob<{ default: unknown }>('../fixtures/*.json')

async function fixture<T>(name: string): Promise<T> {
  const loader = fixtureFiles[`../fixtures/${name}.json`]
  if (!loader) {
    throw new ApiError(
      404,
      'NOT_RECORDED',
      'This request needs the live API. Demo mode only has responses recorded from the real model.',
    )
  }
  return (await loader()).default as T
}

// ---------------------------------------------------------------- live mode
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(API_BASE + path, init)
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      "Couldn't reach the DeepGene API. The free server sleeps when idle and takes about a minute to wake up — please try again shortly.",
    )
  }
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const err = (body as ApiErrorBody | null)?.error
    throw new ApiError(res.status, err?.code ?? 'HTTP_ERROR', err?.message ?? `Request failed (${res.status}).`)
  }
  return body as T
}

/**
 * GET with fallback: if the live API is unreachable or still waking up (free hosting
 * sleeps when idle), show the response recorded from the same real model instead.
 */
async function getOrRecorded<T>(path: string, fixtureName: string): Promise<T> {
  try {
    return await request<T>(path)
  } catch (err) {
    if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
      usingRecorded = true
      return fixture<T>(fixtureName)
    }
    throw err
  }
}

/** True once any report had to be served from recorded data (shown in the navbar). */
export let usingRecorded = false

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

const live = API_MODE === 'live'

export const api = {
  health: async (): Promise<Health> =>
    live ? request<Health>('/health') : { status: 'ok', model_loaded: true, api_version: 'browser' },
  modelInfo: () => (live ? getOrRecorded<ModelInfo>('/model/info', 'model_info') : fixture<ModelInfo>('model_info')),
  modelGenes: () => (live ? getOrRecorded<GeneList>('/model/genes', 'model_genes') : fixture<GeneList>('model_genes')),
  datasetInfo: () => (live ? getOrRecorded<DatasetInfo>('/dataset/info', 'dataset_info') : fixture<DatasetInfo>('dataset_info')),
  performance: () =>
    live ? getOrRecorded<Performance>('/model/performance', 'model_performance') : fixture<Performance>('model_performance'),
  globalExplanation: () =>
    live ? getOrRecorded<GlobalExplanation>('/explain/global', 'explain_global') : fixture<GlobalExplanation>('explain_global'),
  examples: () => (live ? getOrRecorded<ExampleSummary[]>('/examples', 'examples') : fixture<ExampleSummary[]>('examples')),
  example: (id: string) =>
    live ? getOrRecorded<Example>(`/examples/${encodeURIComponent(id)}`, `example_${id}`) : fixture<Example>(`example_${id}`),

  predict: (expression: Record<string, number>) =>
    live ? request<Prediction>('/predict', post({ expression, top_k: 5 })) : inBrowser(async (m) => predictSample(m, expression)),

  explain: (expression: Record<string, number>, targetClass?: string) =>
    live
      ? request<Explanation>('/explain', post({ expression, top_k: 15, target_class: targetClass }))
      : inBrowser(async (m) => explainSample(m, expression, 15, targetClass)),

  predictBatch: async (file: File) => {
    if (live) {
      const form = new FormData()
      form.append('file', file)
      return request<{ sample_id: string; result: Prediction }[]>('/predict/batch', { method: 'POST', body: form })
    }
    if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(413, 'FILE_TOO_LARGE', 'CSV must be at most 20 MB.')
    const text = await file.text()
    return inBrowser(async (m) => {
      const rows = parseCsv(text)
      const out: { sample_id: string; result: Prediction }[] = []
      for (const [i, r] of rows.entries()) {
        out.push({ sample_id: r.id, result: predictSample(m, r.expression, 5, i) })
        if (i % 10 === 9) await nextFrame()
      }
      return out
    })
  },
}

/** Run a computation with the in-browser model, converting model errors to ApiError. */
async function inBrowser<T>(fn: (m: Awaited<ReturnType<typeof loadModel>>) => Promise<T>): Promise<T> {
  try {
    const model = await loadModel()
    await nextFrame()
    return await fn(model)
  } catch (e) {
    if (e instanceof ModelError) throw new ApiError(e.status, e.code, e.message)
    throw e
  }

}
