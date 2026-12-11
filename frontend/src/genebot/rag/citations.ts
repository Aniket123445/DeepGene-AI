import type { Citation, Hit, Source } from './types'

const words = (text: string, n: number) => {
  const w = text.split(/\s+/)
  return w.length <= n ? text : `${w.slice(0, n).join(' ')}…`
}

/** How a source is named under an answer. Details come from stored metadata, never from the AI. */
export function describe(source: Source): string {
  const who = source.authors.join(', ')
  const where = source.book ? `${source.book} · ${source.journal}` : source.journal
  return [who, source.year, where].filter(Boolean).join(' · ')
}

/** The evidence given to the language model: plain passages, no titles for it to copy. */
export function evidenceBlock(hits: Hit[], maxWords = 160): string {
  return hits.map((h, i) => `Passage ${i + 1}:\n${words(h.text, maxWords)}`).join('\n\n')
}

/** Splits an answer into sentences (keeping their punctuation). */
export function sentences(text: string): string[] {
  return text.match(/[^.!?\n]+(?:[.!?]+|$)/g)?.map((x) => x.trim()).filter((x) => x.split(/\s+/).length >= 4) ?? []
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let d = 0
  for (let i = 0; i < a.length; i++) d += a[i] * b[i]
  return d
}

/** A sentence must be at least this similar to a passage to be cited to it. */
export const SUPPORT = 0.72

/**
 * Attaches citations in code, not by the AI: each answer sentence is compared with the
 * passages the AI was given, and cited to the closest one if it is close enough. Citations
 * are numbered per source. Sentences that match no passage get no citation, and are counted.
 */
export function citeBySimilarity(
  answer: string,
  hits: Hit[],
  sentenceVectors: ArrayLike<number>[],
  min = SUPPORT,
): { text: string; citations: Citation[]; unsupported: number; total: number } {
  const clean = answer.replace(/\[(?:S|Source\s*)?\d+(?:\s*[,;]\s*S?\d+)*\]/gi, '').replace(/[ \t]+([.,;:!?])/g, '$1')
  const parts = sentences(clean)
  const sourceOrder: string[] = []
  const citations: Citation[] = []
  let unsupported = 0
  let text = clean
  parts.forEach((sentence, k) => {
    const v = sentenceVectors[k]
    if (!v) return
    let best = -1
    let bestScore = -1
    hits.forEach((h, j) => {
      const sc = dot(v, h.vector)
      if (sc > bestScore) { bestScore = sc; best = j }
    })
    if (bestScore < min) { unsupported++; return }
    const hit = hits[best]
    if (!sourceOrder.includes(hit.source.id)) {
      sourceOrder.push(hit.source.id)
      citations.push(toCitation(hit, sourceOrder.length))
    }
    const n = sourceOrder.indexOf(hit.source.id) + 1
    text = text.replace(sentence, sentence.replace(/([.!?]*)$/, ` [${n}]$1`))
  })
  return { text, citations, unsupported, total: parts.length }
}

export function toCitation(hit: Hit, n: number): Citation {
  return {
    n,
    title: hit.source.title,
    detail: describe(hit.source),
    url: hit.source.url,
    license: hit.source.license,
    credit: hit.source.credit,
    section: hit.section,
    quote: words(hit.text, 60),
  }
}
