import type { CSSProperties, ReactNode } from 'react'
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { C, MONO, SANS, SERIF } from './theme'

export const ease = Easing.bezier(0.22, 1, 0.36, 1)
export const lerp = (f: number, a: number, b: number, from: number, to: number) =>
  interpolate(f, [a, b], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease })

/** Dark gradient stage with a slowly drifting glow. */
export function Stage({ children, glow = C.leaf }: { children?: ReactNode; glow?: string }) {
  const f = useCurrentFrame()
  const x = 50 + Math.sin(f / 90) * 12, y = 40 + Math.cos(f / 120) * 8
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at ${x}% ${y}%, ${glow}33, transparent 60%), linear-gradient(160deg, ${C.bg2}, ${C.bg} 70%)` }}>
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(${C.line} 1px, transparent 1px)`, backgroundSize: '36px 36px', opacity: 0.35 }} />
      {children}
    </AbsoluteFill>
  )
}

/** Fades a whole scene in and out so cuts feel soft. */
export function SceneFade({ children, dur }: { children: ReactNode; dur: number }) {
  const f = useCurrentFrame()
  const o = Math.min(lerp(f, 0, 14, 0, 1), lerp(f, dur - 12, dur, 1, 0))
  const s = lerp(f, 0, 20, 1.03, 1)
  return <AbsoluteFill style={{ opacity: o, transform: `scale(${s})` }}>{children}</AbsoluteFill>
}

/** Text that rises and un-blurs into place. */
export function Reveal({ at = 0, children, style }: { at?: number; children: ReactNode; style?: CSSProperties }) {
  const f = useCurrentFrame()
  const p = lerp(f, at, at + 22, 0, 1)
  return <div style={{ opacity: p, transform: `translateY(${(1 - p) * 28}px)`, filter: `blur(${(1 - p) * 8}px)`, ...style }}>{children}</div>
}

export const Eyebrow = ({ children, at = 0 }: { children: ReactNode; at?: number }) => (
  <Reveal at={at} style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 6, color: C.mint, textTransform: 'uppercase' }}>{children}</Reveal>
)
export const Title = ({ children, at = 0, size = 84 }: { children: ReactNode; at?: number; size?: number }) => (
  <Reveal at={at} style={{ fontFamily: SERIF, fontSize: size, lineHeight: 1.08, color: C.paper, letterSpacing: -1 }}>{children}</Reveal>
)
export const Body = ({ children, at = 0 }: { children: ReactNode; at?: number }) => (
  <Reveal at={at} style={{ fontFamily: SANS, fontSize: 30, lineHeight: 1.45, color: C.muted, maxWidth: 640 }}>{children}</Reveal>
)

/** A real screenshot in a floating browser window, with a camera move (scale + pan) over time. */
export function Screen({ src, from, to, frames, width = 1160, height = 652, url = 'deep-gene-ai.vercel.app', at = 0, style, imgHeight }: {
  src: string; from: [number, number, number]; to: [number, number, number]; frames: [number, number]
  width?: number; height?: number; url?: string; at?: number; style?: CSSProperties; imgHeight?: number
}) {
  const f = useCurrentFrame(); const { fps } = useVideoConfig()
  const enter = spring({ frame: f - at, fps, config: { damping: 200 } })
  const t = lerp(f, frames[0], frames[1], 0, 1)
  const [s, x, y] = [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * t)
  return (
    <div style={{ width, height: height + 44, borderRadius: 18, overflow: 'hidden', background: '#f4f1e8', boxShadow: `0 40px 120px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.08), 0 0 90px ${C.leaf}33`,
      opacity: enter, transform: `translateY(${(1 - enter) * 60}px) rotateX(${(1 - enter) * 8}deg)`, ...style }}>
      <div style={{ height: 44, background: '#e9e5da', display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px' }}>
        {['#e0715f', '#e3b54f', '#7fb36a'].map((c) => <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c }} />)}
        <span style={{ marginLeft: 18, padding: '5px 18px', borderRadius: 8, background: '#f7f4ec', fontFamily: SANS, fontSize: 15, color: '#5c6b60' }}>{url}</span>
      </div>
      <div style={{ width, height, overflow: 'hidden', position: 'relative' }}>
        <Img src={staticFile(`screens/${src}`)} style={{ width, height: imgHeight, position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${x}px, ${y}px) scale(${s})` }} />
      </div>
    </div>
  )
}

/** macOS-style pointer that glides between points and shows a ripple on click. */
export function Cursor({ path, clickAt = [] }: { path: [number, number, number][]; clickAt?: number[] }) {
  const f = useCurrentFrame()
  let x = path[0][1], y = path[0][2]
  for (let i = 1; i < path.length; i++) {
    const [t0, x0, y0] = path[i - 1], [t1, x1, y1] = path[i]
    if (f >= t0) { const p = lerp(f, t0, t1, 0, 1); x = x0 + (x1 - x0) * p; y = y0 + (y1 - y0) * p }
  }
  const click = clickAt.find((c) => f >= c && f < c + 18)
  const r = click !== undefined ? (f - click) / 18 : 0
  const press = click !== undefined && f - click < 5 ? 0.85 : 1
  return (
    <div style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none', opacity: lerp(f, path[0][0], path[0][0] + 8, 0, 1) }}>
      {click !== undefined && <div style={{ position: 'absolute', left: -30 * r, top: -30 * r, width: 60 * r, height: 60 * r, borderRadius: '50%', border: `3px solid ${C.mint}`, opacity: 1 - r }} />}
      <svg width="34" height="34" viewBox="0 0 24 24" style={{ transform: `scale(${press})`, transformOrigin: '0 0', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,.45))' }}>
        <path d="M3 2l7.5 19 2.6-7.9L21 10.5z" fill="#fff" stroke="#111" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

/** Number that counts up from 0. */
export function Count({ to, at, dur = 40, decimals = 0, suffix = '' }: { to: number; at: number; dur?: number; decimals?: number; suffix?: string }) {
  const f = useCurrentFrame()
  const v = lerp(f, at, at + dur, 0, to)
  return <>{v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</>
}
