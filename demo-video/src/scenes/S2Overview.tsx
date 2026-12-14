import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Body, Eyebrow, lerp, Screen, Stage, Title } from '../ui'

export function S2Overview() {
  const f = useCurrentFrame()
  const dash = lerp(f, 150, 175, 0, 1)
  return (
    <Stage>
      <AbsoluteFill style={{ padding: '0 0 0 120px', justifyContent: 'center', gap: 28, width: 760 }}>
        <Eyebrow at={6}>The platform</Eyebrow>
        <Title at={14} size={72}>A bioinformatics lab, in your browser.</Title>
        <Body at={30}>DeepGene AI reads a tumour's gene-expression profile, predicts its cancer type, and shows the genes behind every answer.</Body>
        <Body at={46}>The trained network runs on your device. No server. Data never leaves the page.</Body>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 860, top: 170, perspective: 1600 }}>
        <div style={{ position: 'absolute', opacity: 1 - dash }}>
          <Screen src="landing.png" at={8} frames={[10, 160]} from={[1, 0, 0]} to={[1.18, -60, -40]} width={960} height={540} />
        </div>
        <div style={{ position: 'absolute', opacity: dash }}>
          <Screen src="dashboard.png" at={150} frames={[150, 300]} from={[1, 0, 0]} to={[1.35, -120, -90]} width={960} height={540} url="deep-gene-ai.vercel.app/dashboard" />
        </div>
      </div>
    </Stage>
  )
}
