import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage } from './llm/types'
import { checkWebGPU } from './llm/support'
import { WebLLMProvider } from './llm/webllm'
import { projectAnswer } from './facts'
import { buildMessages } from './prompt'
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
  const pending = useRef<ChatMessage[] | null>(null)

  // The conversation stays only in this browser tab and is gone when it closes.
  useEffect(() => { sessionStorage.setItem(STORE, JSON.stringify(messages)) }, [messages])

  const answer = useCallback(async (history: ChatMessage[]) => {
    if (!provider) return
    setMessages([...history, { role: 'assistant', content: '', origin: { kind: 'model' } }])
    setStatus({ kind: 'thinking' })
    abort.current = new AbortController()
    try {
      for await (const piece of provider.generate(buildMessages(history), { signal: abort.current.signal })) {
        setMessages((m) => [...m.slice(0, -1), { ...m.at(-1)!, content: m.at(-1)!.content + piece }])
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
      if (next.kind === 'ready') {
        pending.current = null
        setWaiting(false)
        void answer(queued)
      } else if (next.kind === 'unsupported' || next.kind === 'error') {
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
    // Questions about DeepGene are answered exactly from its result files: instant, no AI model needed.
    const topics = routeQuestion(question, { followUpToProject: messages.at(-1)?.origin?.kind === 'project' })
    if (topics.length > 0) {
      const { text: answerText, sources } = projectAnswer(topics)
      setMessages([...history, { role: 'assistant', content: answerText, origin: { kind: 'project', sources } }])
      return
    }
    if (provider) { void answer(history); return }
    setMessages([...history, { role: 'assistant', content: '' }])
    pending.current = history
    setWaiting(true)
  }, [messages, status.kind, waiting, answer])

  const retry = useCallback(() => { publish({ kind: 'loading', progress: 0, fromCache: null }); startLoading() }, [])
  const stop = useCallback(() => abort.current?.abort(), [])
  const clear = useCallback(() => { stop(); pending.current = null; setWaiting(false); setMessages([]) }, [stop])

  return { messages, status, waiting, send, stop, clear, retry }
}
