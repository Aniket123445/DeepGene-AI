import type { ChatMessage } from '../llm/types'
import { embedQuestion } from './embedder'
import { loadLibrary } from './search'
import type { Hit } from './types'

/**
 * Below this best-match score the library "does not know": GeneBot says so instead of citing
 * weak matches. Chosen from the retrieval evaluation (docs/genebot-retrieval-eval.md): off-topic max 0.53,
 * on-topic min 0.68, so 0.6 sits between
 * them.
 */
export const MIN_SCORE = 0.6

export interface Retrieval {
  hits: Hit[]
  model: string
  dtype: string
  best: number
  enough: boolean
}

/** Follow-ups that refer back ("and how is it copied?") are searched together with the previous question. */
export function searchQuery(question: string, history: ChatMessage[]): string {
  const previous = [...history].reverse().find((m) => m.role === 'user')?.content
  const refers = /\b(it|its|this|that|these|those|they|them|then)\b/i.test(question) || /^(and|but|so|what about|how about)\b/i.test(question)
  return previous && refers ? `${previous} ${question}` : question
}

export async function retrieve(question: string, history: ChatMessage[], k = 4): Promise<Retrieval> {
  const library = await loadLibrary()
  const { model, dtype, queryPrefix } = library.meta
  const vector = await embedQuestion(searchQuery(question, history), model, dtype, queryPrefix)
  const hits = library.search(vector, k)
  const best = hits[0]?.score ?? 0
  return { hits, best, enough: best >= MIN_SCORE, model, dtype }
}
