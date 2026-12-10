export const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`
export const fixed = (x: number, digits = 3) => x.toFixed(digits)
export const int = (x: number) => Math.round(x).toLocaleString('en-GB')
