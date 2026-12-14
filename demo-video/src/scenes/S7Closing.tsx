import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { C, MONO, SANS, SERIF } from '../theme'
import { Reveal, Stage } from '../ui'
import { Dna, LogoMark } from './Dna'

export function S7Closing() {
  const f = useCurrentFrame()
  return (
    <Stage>
      <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 30 }}><Dna height={200} opacity={0.25} build={40} /></AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 30, marginTop: -60 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <LogoMark size={80} f={f} />
          <Reveal at={6} style={{ fontFamily: SANS, fontWeight: 600, fontSize: 92, color: C.paper, letterSpacing: -2 }}>DeepGene<span style={{ color: C.mint }}>.ai</span></Reveal>
        </div>
        <Reveal at={24} style={{ fontFamily: SERIF, fontSize: 58, color: C.paper }}>Decoding Biology. <span style={{ color: C.mint, fontStyle: 'italic' }}>Empowering Research.</span></Reveal>
        <Reveal at={60} style={{ fontFamily: SANS, fontSize: 30, color: C.muted }}>Where Artificial Intelligence Meets Bioinformatics.</Reveal>
        <Reveal at={90} style={{ fontFamily: MONO, fontSize: 26, color: C.mint, marginTop: 20 }}>deep-gene-ai.vercel.app</Reveal>
      </AbsoluteFill>
      <Reveal at={100} style={{ position: 'absolute', bottom: 36, width: '100%', textAlign: 'center', fontFamily: SANS, fontSize: 18, color: 'rgba(244,241,232,0.45)' }}>
        For educational and research purposes only. Not a clinical diagnostic tool.
      </Reveal>
    </Stage>
  )
}
