import { Fragment, type ReactNode } from 'react'

/** Just enough markdown for chat replies: paragraphs, bullet/numbered lists, **bold**, `code`. Never renders HTML. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong>
    : part.startsWith('`') && part.endsWith('`') ? <code key={i} className="rounded bg-tint px-1 font-mono text-[0.9em]">{part.slice(1, -1)}</code>
    : <Fragment key={i}>{part}</Fragment>)
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/)
  return (
    <div className="space-y-2">
      {blocks.map((block, i) => {
        const lines = block.split('\n')
        if (lines.every((l) => /^\s*([-*]|\d+\.)\s+/.test(l))) {
          const ordered = /^\s*\d+\./.test(lines[0])
          const List = ordered ? 'ol' : 'ul'
          return (
            <List key={i} className={`space-y-1 pl-5 ${ordered ? 'list-decimal' : 'list-disc'}`}>
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>)}
            </List>
          )
        }
        return <p key={i}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l.replace(/^#+\s*/, ''))}</Fragment>)}</p>
      })}
    </div>
  )
}
