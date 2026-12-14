import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { C, SANS, SERIF } from '../theme'
import { lerp, Reveal, Stage } from '../ui'
import { Dna, LogoMark } from './Dna'

export function S1Intro() {
  const f = useCurrentFrame()
  const q = Math.min(lerp(f, 18, 40, 0, 1), lerp(f, 100, 118, 1, 0))
  const dnaY = lerp(f, 100, 140, 0, 170)
  const dnaO = lerp(f, 100, 140, 1, 0.35)
  return (
    <Stage>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', transform: `translateY(${dnaY}px)` }}>
        <Dna build={70} opacity={dnaO} />
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: q }}>
        <div style={{ fontFamily: SERIF, fontSize: 64, color: C.paper, textAlign: 'center', lineHeight: 1.2, maxWidth: 1300, textShadow: '0 4px 40px #000' }}>
          What if AI could uncover the patterns<br />hidden in <span style={{ color: C.mint, fontStyle: 'italic' }}>gene expression</span>?
        </div>
      </AbsoluteFill>
      {f > 112 && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 26, marginTop: -120 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, transform: `scale(${lerp(f, 112, 150, 0.9, 1)})` }}>
            <LogoMark size={96} f={f - 112} />
            <Reveal at={120} style={{ fontFamily: SANS, fontWeight: 600, fontSize: 112, color: C.paper, letterSpacing: -3 }}>
              DeepGene<span style={{ color: C.mint }}>.ai</span>
            </Reveal>
          </div>
          <Reveal at={145} style={{ fontFamily: SANS, fontSize: 30, letterSpacing: 8, color: C.muted, textTransform: 'uppercase' }}>
            Explainable cancer-type classification
          </Reveal>
        </AbsoluteFill>
      )}
    </Stage>
  )
}
