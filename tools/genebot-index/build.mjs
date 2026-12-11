// Build GeneBot's search index from the corpus (Phase G4).
//   node build.mjs <corpus dir> <output dir>
// Output: passages.json (sources + passage text) and vectors.bin (int8, passages x 384).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DIM, DTYPE, MODEL, QUERY_PREFIX, SCALE, embed, passageText } from './embed.mjs'

const [corpusDir, outDir] = process.argv.slice(2)
const lines = (f) => readFileSync(join(corpusDir, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const papers = lines('papers.jsonl')
const chunks = lines('chunks.jsonl')

const kind = (p) => (p.pmcid.startsWith('MPG/') ? 'medlineplus' : p.pmcid.startsWith('NBK') ? 'book' : 'paper')
const sources = papers.map((p) => ({
  id: p.pmcid,
  kind: kind(p),
  title: p.title,
  authors: p.authors.length > 3 ? [...p.authors.slice(0, 3), 'et al.'] : p.authors,
  year: p.year,
  journal: p.journal,
  book: p.book ?? null,
  doi: p.doi,
  pmid: p.pmid,
  url: p.url,
  license: p.license,
  credit: p.credit ?? null,
  topics: p.topics,
}))
const sourceIndex = new Map(sources.map((s, i) => [s.id, i]))
const passages = chunks.map((c) => ({ s: sourceIndex.get(c.pmcid), sec: c.section, t: c.text }))
if (passages.some((p) => p.s === undefined)) throw new Error('chunk without a source')

const started = Date.now()
const vectors = await embed(
  passages.map((p) => passageText(sources[p.s].title, p.sec, p.t)),
  { onProgress: (n, total) => n % 640 === 0 || n === total ? console.log(`embedded ${n}/${total}`) : null },
)
const bin = new Int8Array(vectors.length * DIM)
vectors.forEach((v, i) => v.forEach((x, j) => { bin[i * DIM + j] = Math.round(x * SCALE) }))

mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'vectors.bin'), bin)
writeFileSync(join(outDir, 'passages.json'), JSON.stringify({
  model: MODEL, dtype: DTYPE, dim: DIM, scale: SCALE, queryPrefix: QUERY_PREFIX,
  built: new Date().toISOString().slice(0, 10), sources, passages,
}))
console.log(`${sources.length} sources, ${passages.length} passages, ${((Date.now() - started) / 1000).toFixed(0)} s`)
