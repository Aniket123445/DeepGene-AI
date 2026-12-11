// Shared by the index builder and the evaluation. The website uses the same model, settings
// and query prefix (frontend/src/genebot/rag/), so passage and question vectors match.
import { pipeline } from '@huggingface/transformers'

export const MODEL = 'Xenova/bge-small-en-v1.5'
export const DTYPE = 'q8'
export const DIM = 384
// bge models expect this instruction before a search QUESTION (not before passages).
export const QUERY_PREFIX = 'Represent this sentence for searching relevant passages: '
// Vectors are unit length, so every value is in [-1, 1]: stored as int8 = round(x * 127).
export const SCALE = 127

let extractor = null
export async function embed(texts, { batch = 32, onProgress } = {}) {
  extractor ??= await pipeline('feature-extraction', MODEL, { dtype: DTYPE })
  const out = []
  for (let i = 0; i < texts.length; i += batch) {
    // bge uses the [CLS] token as the sentence vector, then L2-normalises it.
    const t = await extractor(texts.slice(i, i + batch), { pooling: 'cls', normalize: true })
    out.push(...t.tolist())
    onProgress?.(Math.min(i + batch, texts.length), texts.length)
  }
  return out
}

/** What gets embedded for a passage: its source title and section give it context. */
export const passageText = (title, section, text) => `${title}. ${section}. ${text}`
