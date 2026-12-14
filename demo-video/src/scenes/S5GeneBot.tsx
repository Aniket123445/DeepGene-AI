import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion'
import { C, SANS } from '../theme'
import { Eyebrow, lerp, Reveal, Stage, Title } from '../ui'

const chats = [
  { img: 'bot-1.png', q: 'How accurate is DeepGene AI?', tag: 'Exact answers from DeepGene\'s own results' },
  { img: 'bot-2.png', q: 'What is gene expression?', tag: 'Science answers with cited open-access sources' },
  { img: 'bot-3.png', q: 'Which genes matter most for prostate cancer?', tag: 'Explains how the model reasons' },
]
const SEG = 160

export function S5GeneBot() {
  const f = useCurrentFrame()
  const idx = Math.min(chats.length - 1, Math.floor(Math.max(0, f - 40) / SEG))
  return (
    <Stage>
      <AbsoluteFill style={{ padding: '0 0 0 120px', justifyContent: 'center', gap: 26, width: 760 }}>
        <Eyebrow at={4}>GeneBot</Eyebrow>
        <Title at={10} size={68}>A research assistant that runs on your device.</Title>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 10 }}>
          {chats.map((c, i) => {
            const on = i === idx && f > 40
            return (
              <Reveal key={i} at={24 + i * 8} style={{ fontFamily: SANS, fontSize: 28, color: on ? C.paper : C.muted, display: 'flex', alignItems: 'center', gap: 16, transition: 'none' }}>
                <span style={{ width: 10, height: 10, borderRadius: 5, background: on ? C.mint : 'transparent', border: `2px solid ${C.mint}` }} />{c.tag}
              </Reveal>
            )
          })}
          <Reveal at={60} style={{ fontFamily: SANS, fontSize: 22, color: C.muted, marginTop: 14 }}>
            Personal medical questions get a fixed safety reply. Qwen2.5 via WebLLM, 163 open-access sources.
          </Reveal>
        </div>
      </AbsoluteFill>
      {chats.map((c, i) => {
        const start = 40 + i * SEG
        const o = Math.min(lerp(f, start - 10, start + 10, 0, 1), i === chats.length - 1 ? 1 : lerp(f, start + SEG - 10, start + SEG + 6, 1, 0))
        const scroll = 0
        return (
          <div key={i} style={{ position: 'absolute', left: 1080, top: 90, width: 600, height: 900, borderRadius: 26, overflow: 'hidden', opacity: o,
            transform: `translateY(${(1 - o) * 40}px)`, boxShadow: `0 40px 120px rgba(0,0,0,.6), 0 0 80px ${C.leaf}44` }}>
            <Img src={staticFile(`screens/${c.img}`)} style={{ width: 600, transform: `translateY(${scroll}px)` }} />
          </div>
        )
      })}
    </Stage>
  )
}
