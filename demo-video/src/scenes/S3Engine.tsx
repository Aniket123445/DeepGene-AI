import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion'
import { C, MONO, SANS, SERIF } from '../theme'
import { Body, Count, Eyebrow, lerp, Reveal, Screen, Stage, Title } from '../ui'

/** 20,530 genes narrowed to the 5,000 most informative (ANOVA-F), shown as a field of bars. */
function GeneFunnel() {
  const f = useCurrentFrame()
  const cols = 120, rows = 18
  const keep = lerp(f, 60, 110, 1, 5000 / 20530)
  return (
    <AbsoluteFill style={{ padding: '120px 120px', gap: 22 }}>
      <Eyebrow>01 · Data</Eyebrow>
      <Title at={6} size={64}>9,875 tumours. 33 cancer types.</Title>
      <Body at={18}>TCGA Pan-Cancer gene expression via UCSC Xena. Split 70 / 15 / 15 with no patient in two sets.</Body>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 3, marginTop: 30, height: 300 }}>
        {Array.from({ length: cols * rows }, (_, i) => {
          const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
          const kept = r < keep
          const appear = lerp(f, 10 + (i % cols) * 0.3, 30 + (i % cols) * 0.3, 0, 1)
          return <div key={i} style={{ background: kept ? (r < keep * 0.3 ? C.clay : C.mint) : '#ffffff', opacity: appear * (kept ? 0.25 + r * 0.6 / Math.max(keep, 0.2) : lerp(f, 60, 110, 0.18, 0.03)), borderRadius: 2 }} />
        })}
      </div>
      <div style={{ display: 'flex', gap: 60, fontFamily: MONO, fontSize: 30, color: C.paper }}>
        <span><Count to={20530} at={10} dur={40} /> <span style={{ color: C.muted }}>genes measured</span></span>
        <Reveal at={70}><span style={{ color: C.mint }}>→ 5,000</span> <span style={{ color: C.muted }}>most informative, standardised</span></Reveal>
      </div>
    </AbsoluteFill>
  )
}

/** Neural network: 5,000 → 512 → 256 → 128 → 33, with signals flowing left to right. */
function Network() {
  const f = useCurrentFrame()
  const layers = [{ n: 12, label: '5,000', sub: 'genes' }, { n: 10, label: '512', sub: '' }, { n: 8, label: '256', sub: '' }, { n: 6, label: '128', sub: '' }, { n: 9, label: '33', sub: 'cancer types' }]
  const W = 1100, H = 560, x0 = 700
  const pos = layers.map((l, li) => Array.from({ length: l.n }, (_, i) => ({ x: x0 + li * (W / (layers.length - 1)), y: 230 + (H / 2) + (i - (l.n - 1) / 2) * (H / 12) })))
  const edges: { a: { x: number; y: number }; b: { x: number; y: number }; k: number; li: number }[] = []
  pos.forEach((L, li) => li < pos.length - 1 && L.forEach((a, i) => pos[li + 1].forEach((b, j) => edges.push({ a, b, k: i * 31 + j * 17 + li, li }))))
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ padding: '200px 0 0 120px', gap: 22, width: 620 }}>
        <Eyebrow>02 · Model</Eyebrow>
        <Title at={6} size={60}>A neural network, trained in the cloud.</Title>
        <Body at={18}>Three hidden layers with dropout, built in TensorFlow / Keras and trained on GitHub Actions.</Body>
      </AbsoluteFill>
      <svg width={1920} height={1080} style={{ position: 'absolute', left: -40, top: -90 }}>
        {edges.map(({ a, b, k, li }, i) => {
          const show = lerp(f, 10 + li * 10, 30 + li * 10, 0, 1)
          const t = ((f * 1.4 + k * 7) % 90) / 90
          const live = (k % 5 === 0)
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={C.mint} strokeOpacity={0.07 * show} />
              {live && f > 50 && <circle cx={a.x + (b.x - a.x) * t} cy={a.y + (b.y - a.y) * t} r={2.6} fill={k % 3 ? C.mint : C.clay} opacity={show * Math.sin(t * Math.PI)} />}
            </g>
          )
        })}
        {pos.map((L, li) => L.map((p, i) => {
          const show = lerp(f, 6 + li * 10, 24 + li * 10, 0, 1)
          const pulse = 0.5 + 0.5 * Math.sin(f / 8 - li * 0.9 + i)
          return <circle key={`${li}-${i}`} cx={p.x} cy={p.y} r={9 * show} fill={li === 4 ? C.clay : C.bg2} stroke={C.mint} strokeWidth={2} opacity={0.5 + pulse * 0.5} />
        }))}
        {layers.map((l, li) => (
          <text key={li} x={pos[li][0].x} y={pos[li][l.n - 1].y + 64} textAnchor="middle" fill={C.paper} fontFamily={MONO} fontSize={26} opacity={lerp(f, 20 + li * 10, 40 + li * 10, 0, 1)}>
            {l.label}<tspan x={pos[li][0].x} dy={30} fill={C.muted} fontSize={18}>{l.sub}</tspan>
          </text>
        ))}
      </svg>
    </AbsoluteFill>
  )
}

const metrics: [string, number, number, string][] = [['Accuracy', 96.5, 1, '%'], ['Macro-F1', 0.947, 3, ''], ['Balanced accuracy', 94.4, 1, '%'], ['Macro ROC-AUC', 0.999, 3, '']]

function Metrics() {
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ padding: '110px 0 0 120px', gap: 18 }}>
        <Eyebrow>03 · Results</Eyebrow>
        <Title at={6} size={58}>Tested once, on 1,482 unseen tumours.</Title>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 120, top: 330, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '34px 60px', width: 760 }}>
        {metrics.map(([name, v, d, s], i) => (
          <Reveal key={name} at={14 + i * 8}>
            <div style={{ fontFamily: SERIF, fontSize: 92, color: i === 0 ? C.mint : C.paper, letterSpacing: -2 }}><Count to={v} at={16 + i * 8} dur={40} decimals={d} suffix={s} /></div>
            <div style={{ fontFamily: SANS, fontSize: 24, color: C.muted, borderTop: `1px solid ${C.line}`, paddingTop: 10 }}>{name}</div>
          </Reveal>
        ))}
        <Reveal at={70} style={{ gridColumn: 'span 2', fontFamily: SANS, fontSize: 22, color: C.muted }}>
          Honest baseline: logistic regression reaches 96.2%. Most errors: colon vs rectum, which are biologically very similar.
        </Reveal>
      </div>
      <div style={{ position: 'absolute', left: 1000, top: 290, perspective: 1600 }}>
        <Screen src="performance-full.png" at={4} frames={[20, 170]} from={[1, 0, 0]} to={[1, 0, -520]} width={800} height={540} url="deep-gene-ai.vercel.app/performance" />
      </div>
    </AbsoluteFill>
  )
}

export function S3Engine() {
  return (
    <Stage>
      <Sequence durationInFrames={170}><Fade d={170}><GeneFunnel /></Fade></Sequence>
      <Sequence from={170} durationInFrames={160}><Fade d={160}><Network /></Fade></Sequence>
      <Sequence from={330}><Fade d={180}><Metrics /></Fade></Sequence>
    </Stage>
  )
}

function Fade({ children, d }: { children: React.ReactNode; d: number }) {
  const f = useCurrentFrame()
  return <AbsoluteFill style={{ opacity: Math.min(lerp(f, 0, 12, 0, 1), lerp(f, d - 10, d, 1, 0)) }}>{children}</AbsoluteFill>
}
