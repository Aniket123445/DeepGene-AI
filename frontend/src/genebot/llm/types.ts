import type { Citation } from '../rag/types'

/** A chat message in the OpenAI-style shape every provider accepts. */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
  /** Assistant answers only: where the answer came from (kept in the app, never sent to the model). */
  origin?:
    | { kind: 'project'; sources: string[] }
    /** Fixed safety reply: the AI model was not used. */
    | { kind: 'safety' }
    | { kind: 'note' }
    /** Grounded in retrieved passages; `quoted` = shown as quotes without the AI (quick mode). */
    | { kind: 'literature'; citations: Citation[]; removed: number; quoted?: boolean; unsupported?: number; total?: number }
    /** General AI answer; `noEvidence` = the library had nothing close enough. */
    | { kind: 'model'; noEvidence?: boolean }
}

export interface LoadProgress {
  /** 0–1 */
  progress: number
  text: string
}

export interface GenerateOptions {
  temperature?: number
  maxTokens?: number
  signal?: AbortSignal
}

/**
 * Anything that can answer chat messages. GeneBot only talks to this interface, so the
 * model (or a future hosted relay) can change without touching retrieval or prompts.
 */
export interface ChatProvider {
  readonly id: string
  load(onProgress?: (p: LoadProgress) => void): Promise<void>
  /** Streams the reply piece by piece. */
  generate(messages: ChatMessage[], options?: GenerateOptions): AsyncIterable<string>
  unload(): Promise<void>
}
