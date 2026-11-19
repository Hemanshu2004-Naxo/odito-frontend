/**
 * Score states from the odito.ai design reference:
 *   >= 70 good · 50–69 fair · < 50 poor.
 * Class names map onto the reference palette (styles/tokens/colors.css via
 * the @theme bridge in app/globals.css).
 */

/** @typedef {"good" | "fair" | "poor"} ScoreTone */

/**
 * @param {number | null | undefined} score 0–100
 * @returns {ScoreTone | null} null when there is no score
 */
export function scoreTone(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) return null
  const s = Number(score)
  if (s >= 70) return "good"
  if (s >= 50) return "fair"
  return "poor"
}

/** Status word the reference prints next to a score ("Good" / "Fair" / "Needs work"). */
export const TONE_LABEL = { good: "Good", fair: "Fair", poor: "Needs work" }

/** CSS custom property holding each tone's solid colour (rings, bars, dots). */
export const TONE_VAR = { good: "var(--good)", fair: "var(--fair)", poor: "var(--poor)" }

/** Tailwind classes per tone: `pill` = tint + ink text, `text` = ink text, `bg` = solid fill. */
export const TONE_CLASSES = {
  good: { pill: "bg-good-surface text-good-ink", text: "text-good-ink", bg: "bg-good", border: "border-good-border" },
  fair: { pill: "bg-fair-surface text-fair-ink", text: "text-fair-ink", bg: "bg-fair", border: "border-fair-border" },
  poor: { pill: "bg-poor-surface text-poor-ink", text: "text-poor-ink", bg: "bg-poor", border: "border-poor-border" },
}

/**
 * Colour for a signed change (traffic ↑ 12% is good, position ↓ is bad, …).
 * @param {boolean | null} isGood  null = no change / unknown
 */
export function changeTextClass(isGood) {
  if (isGood === null || isGood === undefined) return "text-text-faint"
  return isGood ? "text-good-ink" : "text-poor-ink"
}
