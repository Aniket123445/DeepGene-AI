import { AbsoluteFill } from 'remotion'
import { C, MONO, SANS, SERIF } from './theme'
import { Screen, Stage } from './ui'
import { LogoMark } from './scenes/Dna'

export function Thumbnail() {
  return (
    <Stage>
      <AbsoluteFill style={{ padding: '0 0 0 110px', justifyContent: 'center', gap: 30, width: 900 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <LogoMark size={64} />
          <span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 60, color: C.paper }}>DeepGene<span style={{ color: C.mint }}>.ai</span></span>
        </div>
        <div style={{ fontFamily: SERIF, fontSize: 84, lineHeight: 1.05, color: C.paper }}>Explainable AI for <span style={{ color: C.mint, fontStyle: 'italic' }}>cancer genomics</span></div>
        <div style={{ fontFamily: MONO, fontSize: 26, color: C.muted }}>96.5% accuracy · 33 cancer types · runs in your browser</div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 1000, top: 200, transform: 'rotate(-2deg)' }}>
        <Screen src="classify-full.png" at={-60} frames={[0, 1]} from={[1.45, -480, -330]} to={[1.45, -480, -330]} width={860} height={560} />
      </div>
    </Stage>
  )
}
