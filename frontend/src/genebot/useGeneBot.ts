import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage } from './llm/types'
import { checkWebGPU } from './llm/support'
import { WebLLMProvider } from './llm/webllm'
import { projectAnswer } from './facts'
import { MEDICAL_REPLY, isPersonalMedical } from './safety'
import { GREETING_REPLY, isGreeting } from './greeting'
import { buildMessages, buildRagMessages } from './prompt'
import { citeBySimilarity, sentences, toCitation } from './rag/citations'
import { embedSentences } from './rag/embedder'
import { retrieve, type Retrieval } from './rag/retrieve'
import { routeQuestion } from './router'

export type BotStatus =
  | { kind: 'loading'; progress: number; fromCache: boolean | null }
  | { kind: 'unsupported'; reason: string }
  | { kind: 'ready' }
  | { kind: 'thinking' }
  | { kind: 'error'; message: string }

const STORE = 'genebot.chat'

// One model per page. Loading keeps going if the panel is closed and reopened.
let provider: WebLLMProvider | null = null
let loading: Promise<void> | null = null
let lastStatus: BotStatus = { kind: 'loading', progress: 0, fromCache: null }
const listeners = new Set<(s: BotStatus) => void>()
const publish = (s: BotStatus) => { lastStatus = s; listeners.forEach((l) => l(s)) }

function startLoading() {
  loading ??= (async () => {
    const gpu = await checkWebGPU()
    if (!gpu.ok) return publish({ kind: 'unsupported', reason: gpu.reason })
    try {
      const p = new WebLLMProvider()
      const fromCache = await p.isCached()
      publish({ kind: 'loading', progress: 0, fromCache })
      await p.load((x) => publish({ kind: 'loading', progress: x.progress, fromCache }))
      provider = p
      publish({ kind: 'ready' })
    } catch (e) {
      loading = null
      publish({ kind: 'error', message: (e as Error).message })
    }
  })()
}

function restore(): ChatMessage[] {
  try { return JSON.parse(sessionStorage.getItem(STORE) ?? '[]') } catch { return [] }
}

export function useGeneBot() {
  const [messages, setMessages] = useState<ChatMessage[]>(restore)
  const [status, setStatus] = useState<BotStatus>(lastStatus)
  // A question asked before the model finished loading: answered as soon as it is ready.
  const [waiting, setWaiting] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const pending = useRef<{ history: ChatMessage[]; found: Promise<Retrieval | null> } | null>(null)

  // The conversation stays only in this browser tab and is gone when it closes.
  useEffect(() => { sessionStorage.setItem(STORE, JSON.stringify(messages)) }, [messages])

  const update = (patch: Partial<ChatMessage>) =>
    setMessages((m) => [...m.slice(0, -1), { ...m.at(-1)!, ...patch }])

  /**
   * Science questions: search the library, then answer from the passages with checked
   * citations. If nothing in the library is close enough, give a clearly labelled general
   * answer instead. Without WebGPU (quick mode), show the best passages as quotes.
   */
  const answer = useCallback(async (history: ChatMessage[], found: Promise<Retrieval | null>) => {
    setStatus({ kind: 'thinking' })
    const retrieval = await found
    abort.current = new AbortController()
    if (!provider) {
      // Quick mode: no AI on this device, so quote the sources directly.
      if (retrieval?.enough) {
        const hits = retrieval.hits.slice(0, 2)
        const citations = hits.map((h, i) => toCitation(h, i + 1))
        update({
          content: ['No AI model on this device, so here is what GeneBot\'s sources say:', '',
            ...citations.map((c) => `**${c.title}:** "${c.quote}" [${c.n}]`)].join('\n\n'),
          origin: { kind: 'literature', citations, removed: 0, quoted: true },
        })
      } else {
        update({ content: "I couldn't find this in GeneBot's sources, and this device can't run the AI model for a general answer.", origin: { kind: 'note' } })
      }
      setStatus(lastStatus)
      return
    }
    const grounded = retrieval?.enough === true
    const messages = grounded ? buildRagMessages(history, retrieval!.hits) : buildMessages(history)
    update({ content: '', origin: grounded ? { kind: 'literature', citations: [], removed: 0 } : { kind: 'model', noEvidence: retrieval !== null } })
    try {
      let text = ''
      for await (const piece of provider.generate(messages, { signal: abort.current.signal })) {
        text += piece
        update({ content: text })
      }
      if (grounded) {
        const r = retrieval!
        const clean = text.replace(/\[(?:S|Source\s*)?\d+(?:\s*[,;]\s*S?\d+)*\]/gi, '')
        const vecs = await embedSentences(sentences(clean), r.model, r.dtype)
        const cited = citeBySimilarity(text, r.hits, vecs)
        update({ content: cited.text, origin: { kind: 'literature', citations: cited.citations, removed: 0, unsupported: cited.unsupported, total: cited.total } })
      }
      setStatus({ kind: 'ready' })
    } catch (e) {
      setMessages((m) => m.slice(0, -1))
      setStatus({ kind: 'error', message: (e as Error).message })
    }
  }, [])

  // Opening GeneBot starts the model straight away; a queued question is answered once it is ready.
  useEffect(() => {
    const onStatus = (next: BotStatus) => {
      setStatus(next)
      const queued = pending.current
      if (!queued) return
      if (next.kind === 'ready' || next.kind === 'unsupported') {
        pending.current = null
        setWaiting(false)
        void answer(queued.history, queued.found)
      } else if (next.kind === 'error') {
        pending.current = null
        setWaiting(false)
        setMessages((m) => m.slice(0, -1))
      }
    }
    listeners.add(onStatus)
    startLoading()
    return () => { listeners.delete(onStatus) }
  }, [answer])

  const send = useCallback((text: string) => {
    const question = text.trim()
    if (!question || status.kind === 'thinking' || waiting) return
    const history: ChatMessage[] = [...messages, { role: 'user', content: question }]
    if (isGreeting(question)) {
      setMessages([...history, { role: 'assistant', content: GREETING_REPLY, origin: { kind: 'note' } }])
      return
    }
    if (isPersonalMedical(question)) {
      setMessages([...history, { role: 'assistant', content: MEDICAL_REPLY, origin: { kind: 'safety' } }])
      return
    }
    // Questions about DeepGene are answered exactly from its result files: instant, no AI model needed.
    const topics = routeQuestion(question, { followUpToProject: messages.at(-1)?.origin?.kind === 'project' })
    if (topics.length > 0) {
      const { text: answerText, sources } = projectAnswer(topics)
      setMessages([...history, { role: 'assistant', content: answerText, origin: { kind: 'project', sources } }])
      return
    }
    // Search starts at once, in parallel with the AI model still loading.
    const found = retrieve(question, messages).catch(() => null)
    setMessages([...history, { role: 'assistant', content: '' }])
    if (provider || status.kind === 'unsupported') { void answer(history, found); return }
    pending.current = { history, found }
    setWaiting(true)
  }, [messages, status.kind, waiting, answer])

  const retry = useCallback(() => { publish({ kind: 'loading', progress: 0, fromCache: null }); startLoading() }, [])
  const stop = useCallback(() => abort.current?.abort(), [])
  const clear = useCallback(() => { stop(); pending.current = null; setWaiting(false); setMessages([]) }, [stop])

  return { messages, status, waiting, send, stop, clear, retry }
}
