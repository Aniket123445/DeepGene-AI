import { IconArrowsMaximize, IconArrowsMinimize, IconDna2, IconPlayerStopFilled, IconSend2, IconTrash, IconX } from '@tabler/icons-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../../genebot/llm/types'
import { SUGGESTIONS } from '../../genebot/prompt'
import { useGeneBot } from '../../genebot/useGeneBot'
import { Markdown } from './Markdown'

export default function GeneBotPanel({ onClose }: { onClose: () => void }) {
  const { messages, status, waiting, send, stop, clear, retry } = useGeneBot()
  const [full, setFull] = useState(false)
  const [draft, setDraft] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const ready = status.kind === 'ready'
  const thinking = status.kind === 'thinking'
  const loading = status.kind === 'loading'
  const busy = thinking || waiting
  // Without WebGPU GeneBot still answers: DeepGene facts, and quotes from its sources.
  const canType = true

  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight }, [messages])
  useEffect(() => { input.current?.focus() }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = (text = draft) => {
    if (!canType || busy || !text.trim()) return
    send(text)
    setDraft('')
  }

  const pct = loading ? Math.round(status.progress * 100) : 0

  return (
    <section
      role="dialog"
      aria-label="GeneBot chat"
      className={`genebot-panel fixed z-50 flex flex-col overflow-hidden border border-line bg-surface shadow-2xl ${
        full ? 'inset-3 rounded-2xl sm:inset-6' : 'inset-x-3 bottom-3 top-16 rounded-2xl sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[600px] sm:w-[400px]'
      }`}
    >
      <header className="flex items-center gap-3 bg-forest px-4 py-3 text-paper">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-paper/15"><IconDna2 size={20} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight">GeneBot</h2>
          <p className="flex items-center gap-1.5 text-[11px] text-paper/75">
            <span className={`h-1.5 w-1.5 rounded-full ${ready || thinking ? 'bg-sage-soft' : loading ? 'animate-pulse bg-paper/60' : 'bg-paper/40'}`} />
            {ready ? 'Online · runs on your device' : thinking ? 'Typing…' : loading ? `Getting ready… ${pct}%` : 'Offline'}
          </p>
        </div>
        {messages.length > 0 && (
          <button onClick={clear} className="rounded-full p-2 hover:bg-paper/15" aria-label="Clear chat" title="Clear chat"><IconTrash size={18} /></button>
        )}
        <button onClick={() => setFull((f) => !f)} className="hidden rounded-full p-2 hover:bg-paper/15 sm:block" aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'}>
          {full ? <IconArrowsMinimize size={18} /> : <IconArrowsMaximize size={18} />}
        </button>
        <button onClick={onClose} className="rounded-full p-2 hover:bg-paper/15" aria-label="Close GeneBot"><IconX size={18} /></button>
      </header>

      {loading && (
        <div role="status" className="border-b border-line bg-tint px-4 py-2">
          <div className="h-1 overflow-hidden rounded-full bg-paper"><div className="h-full bg-sage transition-all" style={{ width: `${Math.max(pct, 3)}%` }} /></div>
          <p className="mt-1.5 text-[11px] text-muted">
            {status.fromCache === false
              ? `Downloading the AI model, one time only (${pct}%). You can type your question now.`
              : `Loading the AI model from your device (${pct}%). You can type your question now.`}
          </p>
        </div>
      )}

      <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-[14px] leading-relaxed text-ink">
        <Bubble>
          <p><strong>Hi, I'm GeneBot.</strong> Ask me about DeepGene's data, model and results, or about genetics and machine learning.</p>
        </Bubble>
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="ml-10 rounded-2xl rounded-br-sm bg-tint px-3.5 py-2.5">{m.content}</div>
          ) : (
            <Bubble key={i}>
              {m.content ? (
                <>
                  <Markdown text={m.content} />
                  <Origin message={m} done={!(thinking && i === messages.length - 1)} />
                </>
              )
                : waiting && i === messages.length - 1 ? <span className="text-muted">Getting ready, I'll answer as soon as the model has loaded…</span>
                : <span className="genebot-dots" aria-label="GeneBot is thinking"><i /><i /><i /></span>}
            </Bubble>
          ),
        )}
        {status.kind === 'unsupported' && (
          <p role="alert" className="rounded-lg bg-clay-tint px-3 py-2 text-[13px] text-ink">
            <strong>Quick mode.</strong> {status.reason} The AI model needs WebGPU (a recent Chrome, Edge or Safari on a laptop or desktop), so here GeneBot answers DeepGene questions and quotes its sources without an AI summary.
          </p>
        )}
        {status.kind === 'error' && (
          <p role="alert" className="rounded-lg bg-clay-tint px-3 py-2 text-[13px] text-ink">
            Something went wrong: {status.message}{' '}
            <button onClick={retry} className="font-medium text-forest underline">Try again</button>
          </p>
        )}
      </div>

      {messages.length === 0 && canType && (
        <div className="flex flex-wrap gap-2 px-4 pb-3">
          {SUGGESTIONS.map((q) => (
            <button key={q} onClick={() => submit(q)} className="rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] text-ink transition hover:border-sage hover:bg-tint">{q}</button>
          ))}
        </div>
      )}

      <form className="border-t border-line bg-paper p-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface px-3 py-2 focus-within:border-sage">
          <textarea
            ref={input}
            rows={1}
            value={draft}
            disabled={!canType}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() } }}
            placeholder={canType ? 'Ask about genes, cancer or DeepGene…' : 'Not available in this browser'}
            aria-label="Message GeneBot"
            className="max-h-32 flex-1 resize-none bg-transparent py-1.5 text-[14px] text-ink outline-none placeholder:text-faint disabled:cursor-not-allowed"
          />
          {thinking ? (
            <button type="button" onClick={stop} className="grid h-9 w-9 place-items-center rounded-full bg-clay text-paper" aria-label="Stop answering"><IconPlayerStopFilled size={16} /></button>
          ) : (
            <button type="submit" disabled={!canType || busy || !draft.trim()} className="grid h-9 w-9 place-items-center rounded-full bg-forest text-paper transition disabled:opacity-40" aria-label="Send"><IconSend2 size={17} /></button>
          )}
        </div>
        <p className="mt-2 text-center text-[10.5px] text-faint">Educational preview · can make mistakes · not medical advice · sources cited where found</p>
      </form>
    </section>
  )
}

function Origin({ message, done }: { message: ChatMessage; done: boolean }) {
  if (!done || !message.origin) return null
  const o = message.origin
  if (o.kind === 'project') {
    return (
      <p className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-line pt-2 text-[11px] text-muted">
        <span className="rounded-full bg-tint px-2 py-0.5 font-medium text-forest">DeepGene results</span>
        {o.sources.join(' · ')}
      </p>
    )
  }
  if (o.kind === 'safety') {
    return (
      <p className="mt-2 border-t border-line pt-2 text-[11px] text-muted">
        <span className="rounded-full bg-clay-tint px-2 py-0.5 font-medium text-clay">Safety notice</span> fixed reply · no AI used
      </p>
    )
  }
  if (o.kind === 'literature') {
    return (
      <div className="mt-2 space-y-1.5 border-t border-line pt-2 text-[11px] text-muted">
        <p className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-tint px-2 py-0.5 font-medium text-forest">{o.quoted ? 'Quoted from sources' : 'Answer from sources'}</span>
          {o.quoted ? 'no AI summary' : o.citations.length === 0 ? 'no sentence matched a source closely · treat with care' : 'AI summary · citations matched to sentences by GeneBot · may contain mistakes'}
        </p>
        {o.citations.length > 0 && (
          <ol className="space-y-1.5">
            {o.citations.map((c) => (
              <li key={c.n} className="leading-snug">
                <span className="font-mono text-forest">[{c.n}]</span>{' '}
                <a href={c.url} target="_blank" rel="noreferrer" className="font-medium text-ink underline decoration-line-strong underline-offset-2 hover:decoration-forest">{c.title}</a>
                <span className="block pl-5 text-faint">{c.detail} · {c.license}{c.credit ? ` · ${c.credit}` : ''}</span>
              </li>
            ))}
          </ol>
        )}
        {!!o.unsupported && o.citations.length > 0 && <p className="text-clay">{o.unsupported} of {o.total} sentences matched no source closely and have no citation.</p>}
      </div>
    )
  }
  if (o.kind === 'note') {
    return (
      <p className="mt-2 border-t border-line pt-2 text-[11px] text-faint">
        <span className="rounded-full bg-tint px-2 py-0.5 font-medium text-forest">GeneBot</span> fixed reply · no AI model used
      </p>
    )
  }
  return (
    <p className="mt-2 border-t border-line pt-2 text-[11px] text-faint">
      <span className="rounded-full bg-clay-tint px-2 py-0.5 font-medium text-clay">AI explanation</span>{' '}
      {o.noEvidence ? 'no matching sources found · general knowledge, may contain mistakes' : 'general knowledge, no sources · may contain mistakes'}
    </p>
  )
}

function Bubble({ children }: { children: ReactNode }) {
  return (
    <div className="mr-6 flex gap-2.5">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest text-paper"><IconDna2 size={15} /></span>
      <div className="min-w-0 rounded-2xl rounded-tl-sm border border-line bg-paper px-3.5 py-2.5">{children}</div>
    </div>
  )
}
