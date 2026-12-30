/**
 * Formatting for the System Admin AI Usage page.
 * Money: 4 decimals under one cent ($0.0042, $0.0000), 2 decimals otherwise ($0.00, $1.25); null = no price known ("—").
 * Tokens: 950, 12.4k, 3.2M.
 */
export function formatUsd(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—"
  const abs = Math.abs(value)
  const digits = abs > 0 && abs < 0.01 ? 4 : 2
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

export function formatTokens(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—"
  const abs = Math.abs(value)
  const trim = (n) => n.toFixed(1).replace(/\.0$/, "")
  if (abs >= 1_000_000) return `${trim(value / 1_000_000)}M`
  if (abs >= 1_000) return `${trim(value / 1_000)}k`
  return String(Math.round(value))
}

const DAY = 24 * 60 * 60 * 1000

/** Date-range presets: Today (since UTC midnight), 7d, 30d, 90d, or a custom from/to (YYYY-MM-DD, inclusive). */
export function rangeParams(preset, custom = {}, now = new Date()) {
  if (preset === "custom") return { from: custom.from || undefined, to: custom.to || undefined }
  if (preset === "today") {
    return { from: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString() }
  }
  // 90d sends its own `to`: the API allows at most 90 days, and its own (later) "now" would make the range a little longer
  if (preset === "90d") return { from: new Date(now.getTime() - 90 * DAY).toISOString(), to: now.toISOString() }
  const days = preset === "30d" ? 30 : 7
  return { from: new Date(now.getTime() - days * DAY).toISOString() }
}

/** The custom range check the API also makes (from before to, at most 90 days). An error message, or null. */
export function customRangeError({ from, to } = {}) {
  if (!from || !to) return "Pick both dates."
  const a = new Date(`${from}T00:00:00Z`).getTime()
  const b = new Date(`${to}T00:00:00Z`).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return "Pick valid dates."
  if (a > b) return "The start date must be before the end date."
  if (b - a > 89 * DAY) return "The range can be at most 90 days."
  return null
}
