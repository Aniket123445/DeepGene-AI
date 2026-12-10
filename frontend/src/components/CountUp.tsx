import { useEffect, useRef, useState } from 'react'

/** Counts from 0 to `value` once the element scrolls into view. */
export function CountUp({ value, format, duration = 1400 }: { value: number; format: (x: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const canAnimate =
    typeof IntersectionObserver !== 'undefined' &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [shown, setShown] = useState(canAnimate ? 0 : value)

  useEffect(() => {
    if (!canAnimate || !ref.current) return
    let frame = 0
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      io.disconnect()
      const start = performance.now()
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration)
        setShown(value * (1 - Math.pow(1 - t, 3))) // ease-out cubic
        if (t < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }, { threshold: 0.4 })
    io.observe(ref.current)
    return () => {
      io.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [value, duration, canAnimate])

  return (
    <span ref={ref} className="tabular-nums" aria-label={format(value)}>
      {format(shown)}
    </span>
  )
}
