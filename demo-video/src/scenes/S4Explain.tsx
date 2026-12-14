import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { C, SANS } from '../theme'
import { Body, Cursor, Eyebrow, lerp, Reveal, Screen, Stage, Title } from '../ui'

// Screen placement; the Classify button sits at (302, 398) inside the 1160-px-wide screenshot.
const L = 700, T = 150

export function S4Explain() {
  const f = useCurrentFrame()
  const result = lerp(f, 112, 130, 0, 1)
  const explain = lerp(f, 270, 290, 0, 1)
  return (
    <Stage glow={C.clay}>
      <AbsoluteFill style={{ padding: '0 0 0 120px', justifyContent: 'center', gap: 26, width: 600 }}>
        <Eyebrow at={4}>Prediction + explanation</Eyebrow>
        <Title at={10} size={64}>Not just an answer. The reason.</Title>
        <div style={{ height: 150, position: 'relative' }}>
          <div style={{ position: 'absolute', opacity: 1 - explain }}>
            <Body at={24}>Pick a tumour the model never saw. It predicts the type with a confidence for each of the 33 classes.</Body>
          </div>
          <div style={{ position: 'absolute', opacity: explain }}>
            <Body at={275}>Integrated Gradients shows which genes pushed the model to its answer, cross-checked with SHAP.</Body>
          </div>
        </div>
        <Reveal at={300} style={{ fontFamily: SANS, fontSize: 26, color: C.mint }}>80 of the top-100 genes agree.</Reveal>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: L, top: T, perspective: 1600 }}>
        <div style={{ position: 'absolute', opacity: 1 - result }}>
          <Screen src="classify-selected.png" at={6} frames={[0, 1]} from={[1, 0, 0]} to={[1, 0, 0]} url="deep-gene-ai.vercel.app/classify" />
        </div>
        <div style={{ position: 'absolute', opacity: result * (1 - explain) }}>
          <Screen src="classify-full.png" frames={[130, 265]} from={[1, 0, -120]} to={[1.45, -480, -330]} url="deep-gene-ai.vercel.app/classify" />
        </div>
        <div style={{ position: 'absolute', opacity: explain }}>
          <Screen src="explain-full.png" frames={[280, 450]} from={[1, 0, 0]} to={[1.1, -40, -700]} url="deep-gene-ai.vercel.app/explain" />
        </div>
      </div>
      {f < 125 && <Cursor path={[[30, L + 900, T + 600], [78, L + 302, T + 44 + 398]]} clickAt={[86]} />}
    </Stage>
  )
}
