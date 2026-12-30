/**
 * The change shown under a figure. Pure. Rules:
 *  - both sides must be known numbers, otherwise there is nothing to compare ("none" - never a zero);
 *  - a change too small to show at the figure's own precision is "no change" (a neutral dash), never "-0 (-1.4%)";
 *  - the direction is whether the VALUE went up or down; the tone is whether that is good or bad for this metric.
 */

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null)
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })
const MINUS = "−"

const signed = (abs, digits, prefix, suffix) => {
  const size = Math.abs(abs)
  const text = size >= 10_000 ? compact.format(size) : size.toLocaleString("en-US", { maximumFractionDigits: digits })
  return `${abs > 0 ? "+" : MINUS}${prefix}${text}${suffix}`
}

const percentText = (pct) => {
  if (pct === null) return null
  const size = Math.abs(pct)
  if (size < 0.1) return "<0.1%"
  const text = size < 10 ? size.toFixed(1) : size < 1000 ? String(Math.round(size)) : compact.format(size)
  return `${pct > 0 ? "+" : MINUS}${text}%`
}

/**
 * @param {{ current: number|null|undefined, previous: number|null|undefined, good?: "up"|"down"|null, digits?: number, prefix?: string, suffix?: string, percent?: boolean }} input
 *   `good` = which direction is an improvement (null: neither); `digits` = the decimals the figure itself is shown with; `percent: false` for ranks and scores
 * @returns {{ state: "none"|"flat"|"up"|"down", abs: number|null, text: string|null, tone: "good"|"bad"|"neutral" }}
 */
export function describeDelta({ current, previous, good = "up", digits = 0, prefix = "", suffix = "", percent = true }) {
  const c = num(current)
  const p = num(previous)
  if (c === null || p === null) return { state: "none", abs: null, text: null, tone: "neutral" }
  const abs = c - p
  if (Math.round(Math.abs(abs) * 10 ** digits) === 0) return { state: "flat", abs: 0, text: null, tone: "neutral" }
  const pct = percentText(!percent || p === 0 ? null : (abs / Math.abs(p)) * 100)
  const amount = signed(abs, digits, prefix, suffix)
  return {
    state: abs > 0 ? "up" : "down",
    abs,
    text: pct ? `${amount} (${pct})` : amount,
    tone: good === null ? "neutral" : (abs > 0) === (good === "up") ? "good" : "bad",
  }
}
