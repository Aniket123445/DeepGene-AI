// Turns a question into the same kind of vector as the library's passages: same model
// (bge-small-en-v1.5, 8-bit), same settings, as tools/genebot-index/embed.mjs. Runs on the
// CPU (WebAssembly), so search also works on devices without WebGPU. ~34 MB, downloaded once.
type Extractor = (text: string, options: { pooling: 'cls'; normalize: boolean }) => Promise<{ data: Float32Array }>

let extractor: Promise<Extractor> | null = null

export function loadEmbedder(model: string, dtype: string): Promise<Extractor> {
  extractor ??= (async () => {
    const { pipeline, env } = await import('@huggingface/transformers')
    env.allowLocalModels = false
    return (await pipeline('feature-extraction', model, { dtype: dtype as 'q8' })) as unknown as Extractor
  })().catch((e) => { extractor = null; throw e })
  return extractor
}

export async function embedQuestion(question: string, model: string, dtype: string, prefix: string): Promise<Float32Array> {
  const extract = await loadEmbedder(model, dtype)
  const out = await extract(prefix + question, { pooling: 'cls', normalize: true })
  return out.data
}

/** Vectors for answer sentences (no query prefix: they are compared with passages as equals). */
export async function embedSentences(texts: string[], model: string, dtype: string): Promise<Float32Array[]> {
  const extract = await loadEmbedder(model, dtype)
  const out: Float32Array[] = []
  for (const t of texts) out.push((await extract(t, { pooling: 'cls', normalize: true })).data)
  return out
}
