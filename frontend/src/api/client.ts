/**
 * API client with two modes:
 *
 *  - "fixtures" (default in Phase 10): responses come from JSON files recorded from the
 *    REAL API running on the REAL model (backend/scripts/smoke_test_api.py --record).
 *    Nothing is invented; requests that were not recorded fail with a clear message.
 *  - "live": requests go to the FastAPI backend (VITE_API_BASE, default same origin,
 *    proxied to localhost:8000 in development).
 */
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

export const API_MODE: 'fixtures' | 'live' =
  import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'fixtures'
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
    throw new ApiError(0, 'NETWORK_ERROR', "Couldn't reach the DeepGene API. Is the backend running?")
  }
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const err = (body as ApiErrorBody | null)?.error
    throw new ApiError(res.status, err?.code ?? 'HTTP_ERROR', err?.message ?? `Request failed (${res.status}).`)
  }
  return body as T
}

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

const live = API_MODE === 'live'

export const api = {
  health: () => (live ? request<Health>('/health') : fixture<Health>('health')),
  modelInfo: () => (live ? request<ModelInfo>('/model/info') : fixture<ModelInfo>('model_info')),
  modelGenes: () => (live ? request<GeneList>('/model/genes') : fixture<GeneList>('model_genes')),
  datasetInfo: () => (live ? request<DatasetInfo>('/dataset/info') : fixture<DatasetInfo>('dataset_info')),
  performance: () =>
    live ? request<Performance>('/model/performance') : fixture<Performance>('model_performance'),
  globalExplanation: () =>
    live ? request<GlobalExplanation>('/explain/global') : fixture<GlobalExplanation>('explain_global'),
  examples: () => (live ? request<ExampleSummary[]>('/examples') : fixture<ExampleSummary[]>('examples')),
  example: (id: string) =>
    live ? request<Example>(`/examples/${encodeURIComponent(id)}`) : fixture<Example>(`example_${id}`),

  /** `exampleId` lets demo mode return the recorded prediction for a known example. */
  predict: (expression: Record<string, number>, exampleId?: string) =>
    live
      ? request<Prediction>('/predict', post({ expression, top_k: 5 }))
      : fixture<Prediction>(`predict_${exampleId ?? '__custom__'}`),

  explain: (expression: Record<string, number>, exampleId?: string, targetClass?: string) =>
    live
      ? request<Explanation>('/explain', post({ expression, top_k: 15, target_class: targetClass }))
      : fixture<Explanation>(`explain_${exampleId ?? '__custom__'}`),

  predictBatch: async (file: File) => {
    if (!live) {
      throw new ApiError(404, 'NOT_RECORDED', 'CSV upload needs the live API (connected in Phase 11).')
    }
    const form = new FormData()
    form.append('file', file)
    return request<{ sample_id: string; result: Prediction }[]>('/predict/batch', {
      method: 'POST',
      body: form,
    })
  },
}
