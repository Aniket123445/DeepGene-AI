import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { C, SANS } from '../theme'
import { Eyebrow, lerp, Stage, Title } from '../ui'

const groups: [string, string[]][] = [
  ['Machine learning', ['Python', 'TensorFlow / Keras', 'scikit-learn', 'SHAP']],
  ['Web app', ['React', 'TypeScript', 'Tailwind CSS', 'TensorFlow.js', 'Vite']],
  ['GeneBot', ['WebLLM · Qwen2.5', 'Transformers.js', 'NCBI / PMC open access']],
  ['Pipeline', ['GitHub Actions', 'Vercel']],
]

export function S6Stack() {
  const f = useCurrentFrame()
  let n = 0
  return (
    <Stage>
      <AbsoluteFill style={{ padding: '120px', gap: 20 }}>
        <Eyebrow>Built with</Eyebrow>
        <Title at={6} size={64}>Open tools, end to end.</Title>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '46px 80px', marginTop: 50 }}>
          {groups.map(([g, items]) => (
            <div key={g}>
              <div style={{ fontFamily: SANS, fontSize: 22, letterSpacing: 4, textTransform: 'uppercase', color: C.mint, marginBottom: 16 }}>{g}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                {items.map((t) => {
                  const at = 14 + n++ * 5
                  const p = lerp(f, at, at + 16, 0, 1)
                  return <span key={t} style={{ fontFamily: SANS, fontSize: 28, color: C.paper, padding: '12px 24px', borderRadius: 999, border: `1px solid ${C.line}`, background: 'rgba(159,211,172,0.07)',
                    opacity: p, transform: `translateY(${(1 - p) * 20}px) scale(${0.9 + p * 0.1})`, boxShadow: `0 0 ${30 * p}px ${C.leaf}22` }}>{t}</span>
                })}
              </div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </Stage>
  )
}
