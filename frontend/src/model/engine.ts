/**
 * DeepGene in the browser: the trained network, preprocessing and Integrated Gradients,
 * re-implemented in TypeScript so the website needs no server.
 *
 * The files in public/model/ are exported from the real Keras model by
 * backend/scripts/export_web_model.py (BatchNorm folded into the Dense layers, an exact
 * transformation). Unit tests check this code against predictions and explanations
 * recorded from the real FastAPI + TensorFlow service.
 */
import type { Explanation, GeneAttribution, Prediction } from '../api/types'

export interface ModelMeta {
  format: string
  classes: string[]
  genes: string[]
  medians: number[]
  mean: number[]
  scale: number[]
  input_genes: string[]
  layers: { in: number; out: number; activation: 'relu' | 'softmax'; offset: number }[]
  max_missing_fraction: number
  ig_steps: number
  disclaimer: string
}

export interface WebModel {
  meta: ModelMeta
  W: Float32Array[] // per layer, row-major [in][out]
  b: Float32Array[]
  inputGenes: Set<string>
}

export class ModelError extends Error {
  readonly code: string
  readonly status: number
  constructor(status: number, code: string, message: string) {
    super(message)
    this.code = code
    this.status = status
  }
}

export function buildModel(meta: ModelMeta, buffer: ArrayBuffer): WebModel {
  const all = new Float32Array(buffer)
  const W: Float32Array[] = []
  const b: Float32Array[] = []
  for (const l of meta.layers) {
    W.push(all.subarray(l.offset, l.offset + l.in * l.out))
    b.push(all.subarray(l.offset + l.in * l.out, l.offset + l.in * l.out + l.out))
  }
  return { meta, W, b, inputGenes: new Set(meta.input_genes) }
}

// ------------------------------------------------------------------ preprocessing
export interface Prepared {
  x: Float64Array
  missing: number
  unknown: number
}

/** Median-impute missing genes, then standardise (same as the sklearn pipeline). */
export function prepare(model: WebModel, sample: Record<string, number>, index = 0): Prepared {
  const { genes, medians, mean, scale, max_missing_fraction } = model.meta
  const x = new Float64Array(genes.length)
  let missing = 0
  for (let j = 0; j < genes.length; j++) {
    const v = sample[genes[j]]
    const present = typeof v === 'number' && Number.isFinite(v)
    if (!present) missing++
    x[j] = ((present ? v : medians[j]) - mean[j]) / scale[j]
  }
  const frac = missing / genes.length
  if (frac > max_missing_fraction) {
    throw new ModelError(
      422,
      'TOO_MANY_MISSING_GENES',
      `Sample ${index}: ${missing} of ${genes.length} model genes are missing (${Math.round(frac * 100)}%); the limit is ${Math.round(max_missing_fraction * 100)}%.`,
    )
  }
  let unknown = 0
  for (const g of Object.keys(sample)) if (!model.inputGenes.has(g)) unknown++
  return { x, missing, unknown }
}

// ------------------------------------------------------------------ network
/** Forward pass. Returns probabilities and every layer's output (for backprop). */
export function forward(model: WebModel, x: Float64Array): { p: Float64Array; acts: Float64Array[] } {
  const acts: Float64Array[] = [x]
  let h = x
  model.meta.layers.forEach((l, li) => {
    const W = model.W[li]
    const z = new Float64Array(l.out)
    z.set(model.b[li])
    for (let i = 0; i < l.in; i++) {
      const hi = h[i]
      if (hi === 0) continue // ReLU outputs are often exactly zero
      const row = i * l.out
      for (let o = 0; o < l.out; o++) z[o] += hi * W[row + o]
    }
    if (l.activation === 'relu') {
      for (let o = 0; o < l.out; o++) if (z[o] < 0) z[o] = 0
    } else {
      let max = -Infinity
      for (const v of z) max = Math.max(max, v)
      let sum = 0
      for (let o = 0; o < l.out; o++) sum += z[o] = Math.exp(z[o] - max)
      for (let o = 0; o < l.out; o++) z[o] /= sum
    }
    acts.push(z)
    h = z
  })
  return { p: h, acts }
}

/**
 * Integrated Gradients of the target-class probability, zero baseline (the average
 * training tumour), right Riemann sum with `steps` points: identical to the backend.
 */
export function integratedGradients(model: WebModel, x: Float64Array, target: number, steps = model.meta.ig_steps): Float64Array {
  const total = new Float64Array(x.length)
  const L = model.meta.layers
  for (let s = 1; s <= steps; s++) {
    const a = s / steps
    const xa = x.map((v) => v * a)
    const { p, acts } = forward(model, xa)
    // d p_t / d z_k = p_t (1[k = t] - p_k)
    let g = new Float64Array(p.length)
    for (let k = 0; k < p.length; k++) g[k] = -p[k] * p[target]
    g[target] += p[target]
    for (let li = L.length - 1; li >= 0; li--) {
      const { in: nin, out } = L[li]
      const W = model.W[li]
      const gi = new Float64Array(nin)
      for (let i = 0; i < nin; i++) {
        if (li > 0 && acts[li][i] <= 0) continue // ReLU of the previous layer blocks the gradient
        let acc = 0
        const row = i * out
        for (let o = 0; o < out; o++) acc += W[row + o] * g[o]
        gi[i] = acc
      }
      g = gi
    }
    for (let i = 0; i < x.length; i++) total[i] += g[i]
  }
  for (let i = 0; i < x.length; i++) total[i] = (x[i] * total[i]) / steps
  return total
}

// ------------------------------------------------------------------ API-shaped results
export function predictSample(model: WebModel, sample: Record<string, number>, topK = 5, index = 0): Prediction {
  const { classes, disclaimer } = model.meta
  const prep = prepare(model, sample, index)
  const { p } = forward(model, prep.x)
  const order = [...p.keys()].sort((a, b) => p[b] - p[a])
  const warnings: string[] = []
  if (prep.missing) warnings.push(`${prep.missing} model genes were missing and imputed with training medians.`)
  if (prep.unknown) warnings.push(`${prep.unknown} supplied genes are not used by the model and were ignored.`)
  return {
    predicted_class: classes[order[0]],
    confidence: p[order[0]],
    top_predictions: order.slice(0, topK).map((j) => ({ cancer_type: classes[j], probability: p[j] })),
    probabilities: Object.fromEntries(classes.map((c, j) => [c, p[j]])),
    genes_imputed: prep.missing,
    genes_ignored: prep.unknown,
    warnings,
    disclaimer,
  }
}

export function explainSample(model: WebModel, sample: Record<string, number>, topK = 15, targetClass?: string): Explanation {
  const { classes, genes, disclaimer } = model.meta
  const prep = prepare(model, sample)
  const { p } = forward(model, prep.x)
  let target = p.indexOf(Math.max(...p))
  if (targetClass !== undefined) {
    target = classes.indexOf(targetClass)
    if (target < 0) throw new ModelError(422, 'UNKNOWN_CLASS', `Unknown cancer type: '${targetClass}'`)
  }
  const attr = integratedGradients(model, prep.x, target)
  const order = [...attr.keys()].sort((a, b) => Math.abs(attr[b]) - Math.abs(attr[a])).slice(0, topK)
  const top: GeneAttribution[] = order.map((j) => ({
    gene: genes[j],
    attribution: attr[j],
    direction: attr[j] > 0 ? 'supports' : 'opposes',
    input_value: genes[j] in sample ? sample[genes[j]] : null,
    standardised_value: prep.x[j],
  }))
  return {
    target_class: classes[target],
    target_probability: p[target],
    method: 'integrated_gradients',
    baseline: 'average training tumour (all standardised genes = 0)',
    top_genes: top,
    attribution_sum: attr.reduce((a, v) => a + v, 0),
    interpretation_note:
      "Attributions show which genes moved THIS model's prediction relative to an average tumour. They reflect statistical associations in TCGA data, not biological causation.",
    disclaimer,
  }
}

// ------------------------------------------------------------------ CSV
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
export const MAX_BATCH_ROWS = 100

/** Rows = samples, first column = sample id, header = gene symbols. */
export function parseCsv(text: string): { id: string; expression: Record<string, number> }[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '')
  if (lines.length < 2) throw new ModelError(400, 'INVALID_CSV', 'CSV contains no samples.')
  const header = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''))
  if (header.length < 2) throw new ModelError(400, 'INVALID_CSV', 'CSV needs a sample id column and gene columns.')
  const rows = lines.slice(1)
  if (rows.length > MAX_BATCH_ROWS) throw new ModelError(413, 'TOO_MANY_ROWS', `At most ${MAX_BATCH_ROWS} samples per file.`)
  return rows.map((line, r) => {
    const cells = line.split(',')
    if (cells.length !== header.length) {
      throw new ModelError(400, 'INVALID_CSV', `Row ${r + 2} has ${cells.length} values; the header has ${header.length}.`)
    }
    const expression: Record<string, number> = {}
    for (let c = 1; c < header.length; c++) {
      const raw = cells[c].trim()
      if (raw === '') continue
      const v = Number(raw)
      if (Number.isFinite(v)) expression[header[c]] = v
    }
    return { id: cells[0].trim().replace(/^"|"$/g, ''), expression }
  })
}

// ------------------------------------------------------------------ loading
let loading: Promise<WebModel> | null = null

/** Download the model once (≈11 MB, cached by the browser afterwards). */
export function loadModel(): Promise<WebModel> {
  loading ??= (async () => {
    const base = `${import.meta.env.BASE_URL}model/`
    const [metaRes, binRes] = await Promise.all([fetch(base + 'meta.json'), fetch(base + 'weights.bin')])
    if (!metaRes.ok || !binRes.ok) throw new ModelError(503, 'MODEL_UNAVAILABLE', 'Could not download the model files.')
    return buildModel((await metaRes.json()) as ModelMeta, await binRes.arrayBuffer())
  })().catch((e) => {
    loading = null
    throw e
  })
  return loading
}

/** Let the browser paint (e.g. a spinner) before heavy maths. */
export const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0))
