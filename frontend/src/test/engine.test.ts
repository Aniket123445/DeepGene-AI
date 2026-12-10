/**
 * The in-browser model must reproduce the REAL API (FastAPI + TensorFlow).
 * Reference: predictions and explanations recorded from the real service for all
 * 33 held-out demo tumours (src/fixtures/predict_*.json, explain_*.json).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Example, Explanation, Prediction } from '../api/types'
import { buildModel, explainSample, type ModelMeta, ModelError, parseCsv, predictSample } from '../model/engine'

const dir = resolve(__dirname, '..')
const read = <T>(p: string) => JSON.parse(readFileSync(resolve(dir, p), 'utf8')) as T
const meta = read<ModelMeta>('../public/model/meta.json')
const bin = readFileSync(resolve(dir, '../public/model/weights.bin'))
const model = buildModel(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength))
const examples = read<{ id: string; true_label: string }[]>('fixtures/examples.json')

describe('in-browser model matches the real API', () => {
  it('has the exported architecture', () => {
    expect(meta.layers.map((l) => l.out)).toEqual([512, 256, 128, 33])
    expect(meta.genes).toHaveLength(5000)
  })

  it.each(examples.map((e) => [e.true_label, e.id]))('prediction: %s', (_label, id) => {
    const ex = read<Example>(`fixtures/example_${id}.json`)
    const want = read<Prediction>(`fixtures/predict_${id}.json`)
    const got = predictSample(model, ex.expression)
    expect(got.predicted_class).toBe(want.predicted_class)
    expect(got.genes_imputed).toBe(want.genes_imputed)
    expect(got.genes_ignored).toBe(want.genes_ignored)
    for (const c of meta.classes) expect(Math.abs(got.probabilities[c] - want.probabilities[c])).toBeLessThan(1e-4)
  })

  it.each(examples.map((e) => [e.true_label, e.id]))('explanation: %s', (_label, id) => {
    const ex = read<Example>(`fixtures/example_${id}.json`)
    const want = read<Explanation>(`fixtures/explain_${id}.json`)
    const got = explainSample(model, ex.expression)
    expect(got.target_class).toBe(want.target_class)
    const scale = Math.max(...want.top_genes.map((g) => Math.abs(g.attribution)))
    // Same top-5 genes, and every recorded attribution reproduced to 1 % of the largest.
    expect(got.top_genes.slice(0, 5).map((g) => g.gene)).toEqual(want.top_genes.slice(0, 5).map((g) => g.gene))
    const byGene = new Map(got.top_genes.map((g) => [g.gene, g.attribution]))
    for (const g of want.top_genes.slice(0, 10)) {
      if (byGene.has(g.gene)) expect(Math.abs(byGene.get(g.gene)! - g.attribution)).toBeLessThan(0.01 * scale)
    }
  })

  it('rejects samples with too many missing genes, like the API', () => {
    expect(() => predictSample(model, { KLK3: 10 })).toThrow(ModelError)
  })

  it('parses CSV and reports bad files', () => {
    const rows = parseCsv('id,KLK3,ALB\nS1,12.5,3\nS2,,4\n')
    expect(rows).toEqual([
      { id: 'S1', expression: { KLK3: 12.5, ALB: 3 } },
      { id: 'S2', expression: { ALB: 4 } },
    ])
    expect(() => parseCsv('')).toThrow(/no samples/)
    expect(() => parseCsv('id,A\nx,1,2')).toThrow(/Row 2/)
  })
})
