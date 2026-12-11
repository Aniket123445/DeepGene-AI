import type { ChatMessage } from './llm/types'
import { projectSummary } from './facts'

const RULES = `You are GeneBot, the research assistant of DeepGene AI, an educational project.

Answer general science questions (genetics, gene expression, molecular biology, cancer biology, bioinformatics, machine learning) clearly and simply, for a student.

Rules:
- Only state what you are confident is established textbook knowledge. If you are not sure, say so plainly.
- Never invent references, authors, studies, DOIs, numbers or statistics. You have no papers to cite.
- Do not make claims about DeepGene's data, results or behaviour. If asked, say those answers come from DeepGene's result files and suggest asking directly, e.g. "How accurate is DeepGene?".
- Never give a diagnosis, prognosis or treatment advice.
- Keep answers short: at most about 120 words, or a short list.

Background (for context only): ${projectSummary()}`

/** Recent turns only: a small model works best with a short prompt. */
const MAX_HISTORY = 6

export function buildMessages(history: ChatMessage[]): ChatMessage[] {
  return [
    { role: 'system', content: RULES },
    // Only role and text go to the model; long DeepGene fact answers are shortened to a note.
    ...history.slice(-MAX_HISTORY).map(({ role, content, origin }) => ({
      role,
      content: origin?.kind === 'project' ? '(Answered with DeepGene facts from its result files.)' : content,
    })),
  ]
}

export const SUGGESTIONS = [
  'How accurate is DeepGene AI?',
  'Which cancer types get confused most?',
  'What is gene expression?',
  'How does a neural network learn?',
  'How does DeepGene explain predictions?',
  'Which dataset does DeepGene use?',
]
