// Evaluate GeneBot retrieval on a fixed question set (Phase G4).
//   node eval.mjs <index dir> [report.md]
// A question is a hit at k when one of its top-k passages comes from an expected source
// (by id) or from a source collected for an expected topic. Out-of-scope questions have no
// right answer: their best score is used to choose the "not enough evidence" threshold.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DIM, QUERY_PREFIX, SCALE, embed } from './embed.mjs'

const [indexDir, reportPath] = process.argv.slice(2)
const meta = JSON.parse(readFileSync(join(indexDir, 'passages.json'), 'utf8'))
const vectors = new Int8Array(readFileSync(join(indexDir, 'vectors.bin')).buffer.slice(0))
const questions = readFileSync(new URL('./eval.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))

// Same scoring as the website: cosine similarity = dot product of unit vectors.
function search(q, k) {
  const scores = new Float32Array(meta.passages.length)
  for (let i = 0; i < meta.passages.length; i++) {
    let dot = 0
    for (let j = 0; j < DIM; j++) dot += q[j] * vectors[i * DIM + j]
    scores[i] = dot / SCALE
  }
  return [...scores.keys()].sort((a, b) => scores[b] - scores[a]).slice(0, k).map((i) => ({ i, score: scores[i] }))
}

const started = Date.now()
const qv = await embed(questions.map((q) => QUERY_PREFIX + q.q))
const rows = questions.map((q, n) => {
  const top = search(qv[n], 5)
  const relevant = (hit) => {
    const src = meta.sources[meta.passages[hit.i].s]
    return (q.ids ?? []).includes(src.id) || (q.topics ?? []).some((t) => src.topics.includes(t))
  }
  const rank = top.findIndex(relevant)
  return {
    ...q,
    best: top[0].score,
    rank: rank === -1 ? null : rank + 1,
    top: top.slice(0, 3).map((h) => `${meta.sources[meta.passages[h.i].s].title.slice(0, 70)} (${h.score.toFixed(3)})`),
  }
})

const inScope = rows.filter((r) => r.cat !== 'out_of_scope')
const outScope = rows.filter((r) => r.cat === 'out_of_scope')
const rate = (rs, k) => rs.filter((r) => r.rank && r.rank <= k).length / rs.length
const mrr = (rs) => rs.reduce((s, r) => s + (r.rank ? 1 / r.rank : 0), 0) / rs.length
const cats = [...new Set(inScope.map((r) => r.cat))]
const maxOut = Math.max(...outScope.map((r) => r.best))
const minIn = Math.min(...inScope.map((r) => r.best))
const summary = {
  questions: rows.length,
  hit_at_1: rate(inScope, 1), hit_at_5: rate(inScope, 5), mrr: mrr(inScope),
  by_category: Object.fromEntries(cats.map((c) => {
    const rs = inScope.filter((r) => r.cat === c)
    return [c, { n: rs.length, hit_at_1: rate(rs, 1), hit_at_5: rate(rs, 5) }]
  })),
  best_score_in_scope: { min: minIn, median: inScope.map((r) => r.best).sort()[Math.floor(inScope.length / 2)] },
  best_score_out_of_scope: { max: maxOut },
  // Midway between the off-topic maximum and the on-topic minimum (if they separate).
  suggested_threshold: Number(((maxOut + minIn) / 2).toFixed(3)),
  separable: minIn > maxOut,
  seconds: Math.round((Date.now() - started) / 1000),
}
console.log(JSON.stringify(summary, null, 2))

const pct = (x) => `${(x * 100).toFixed(0)}%`
const md = [
  '# GeneBot retrieval evaluation', '',
  `Index: ${meta.passages.length} passages from ${meta.sources.length} sources (${meta.model}, ${meta.dtype}).`,
  `In-scope questions: ${inScope.length}. Hit@1 ${pct(summary.hit_at_1)} · Hit@5 ${pct(summary.hit_at_5)} · MRR ${summary.mrr.toFixed(2)}.`, '',
  '| Category | n | Hit@1 | Hit@5 |', '|---|---|---|---|',
  ...cats.map((c) => `| ${c} | ${summary.by_category[c].n} | ${pct(summary.by_category[c].hit_at_1)} | ${pct(summary.by_category[c].hit_at_5)} |`), '',
  `Best score, in-scope: min ${minIn.toFixed(3)} · out-of-scope: max ${maxOut.toFixed(3)} → ${summary.separable ? `separable; threshold ${summary.suggested_threshold}` : 'overlap: threshold cannot fully separate them'}.`, '',
  '| Question | Category | Rank of first relevant | Best score | Top 3 |', '|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.q} | ${r.cat} | ${r.rank ?? (r.cat === 'out_of_scope' ? '—' : 'miss')} | ${r.best.toFixed(3)} | ${r.top.join('<br>')} |`),
].join('\n')
if (reportPath) writeFileSync(reportPath, md + '\n')
