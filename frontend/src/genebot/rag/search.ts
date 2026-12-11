import type { Hit, IndexMeta } from './types'

/**
 * GeneBot's library in the browser: passage text + one int8 vector (384 numbers) per passage,
 * built by tools/genebot-index in GitHub Actions. Search = cosine similarity, which for unit
 * vectors is just the dot product. A few thousand passages take a few milliseconds.
 */
export class Library {
  readonly meta: IndexMeta
  private readonly vectors: Int8Array

  constructor(meta: IndexMeta, vectors: Int8Array) {
    if (vectors.length !== meta.passages.length * meta.dim) throw new Error('Index files do not match')
    this.meta = meta
    this.vectors = vectors
  }

  vector(i: number): Float32Array {
    const { dim, scale } = this.meta
    return Float32Array.from(this.vectors.subarray(i * dim, (i + 1) * dim), (x) => x / scale)
  }

  search(query: ArrayLike<number>, k = 5): Hit[] {
    const { dim, scale, passages, sources } = this.meta
    const scores = new Float32Array(passages.length)
    for (let i = 0; i < passages.length; i++) {
      let dot = 0
      const o = i * dim
      for (let j = 0; j < dim; j++) dot += query[j] * this.vectors[o + j]
      scores[i] = dot / scale
    }
    const order = Array.from(scores.keys()).sort((a, b) => scores[b] - scores[a])
    const hits: Hit[] = []
    const perSource = new Map<number, number>()
    for (const i of order) {
      // At most two passages from one source, so the answer draws on more than one paper.
      const s = passages[i].s
      if ((perSource.get(s) ?? 0) >= 2) continue
      perSource.set(s, (perSource.get(s) ?? 0) + 1)
      hits.push({ passage: i, vector: this.vector(i), score: scores[i], source: sources[s], section: passages[i].sec, text: passages[i].t })
      if (hits.length === k) break
    }
    return hits
  }
}

const base = () => import.meta.env.BASE_URL

let library: Promise<Library> | null = null
/** Downloads the library once per page (a few MB, cached by the browser). */
export function loadLibrary(): Promise<Library> {
  library ??= (async () => {
    const [meta, bin] = await Promise.all([
      fetch(`${base()}genebot/passages.json`).then((r) => { if (!r.ok) throw new Error('GeneBot library not found'); return r.json() as Promise<IndexMeta> }),
      fetch(`${base()}genebot/vectors.bin`).then((r) => { if (!r.ok) throw new Error('GeneBot library not found'); return r.arrayBuffer() }),
    ])
    return new Library(meta, new Int8Array(bin))
  })().catch((e) => { library = null; throw e })
  return library
}
