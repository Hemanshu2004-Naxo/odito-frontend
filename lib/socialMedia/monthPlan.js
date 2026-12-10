/**
 * Calendar v5 month plan - pure display helpers (no React, no API). The server decides and validates everything;
 * these only label and summarise what it returns.
 */

// v5 has no Reels (owner decision 2026-12-08): every month is Statics + Carousels.
export const FORMATS = ['static_post', 'carousel']
export const FORMAT_LABELS = { static_post: 'Static', carousel: 'Carousel' }
export const FORMAT_PLURALS = { static_post: 'Statics', carousel: 'Carousels' }
export const FUNNEL_LABELS = { tofu: 'Reach new people', mofu: 'Build trust', bofu: 'Ask for action' }
export const FUNNEL_SHORT = { tofu: 'Reach', mofu: 'Trust', bofu: 'Action' }
export const OBJECTIVE_LABELS = { awareness: 'Awareness', engagement: 'Engagement', traffic: 'Traffic', lead_generation: 'Leads', conversion: 'Sales' }
export const KPI_LABELS = { reach: 'Reach', views: 'Views', comments: 'Comments', shares: 'Shares', saves: 'Saves', link_clicks: 'Link clicks', dms: 'DMs', calls: 'Calls', form_submissions: 'Form fills', purchases: 'Purchases', bookings: 'Bookings' }
export const KEY_DATE_TYPES = [
  { value: 'event', label: 'Event' }, { value: 'offer', label: 'Offer' }, { value: 'launch', label: 'Launch' }, { value: 'holiday', label: 'Holiday' }, { value: 'other', label: 'Other' },
]
export const TIME_NOTE = 'Starting estimate: Odito will suggest better times once it has your own account data.'

/** The default mix for 12 posts (the server scales it to the month's real number of posts). */
export function defaultMix() {
  return { static_post: 6, carousel: 6 }
}

/** Largest-remainder scaling to `total` (same rule as the server, so the steppers start at what the server would choose). */
export function scaleMix(mix, total) {
  const w = FORMATS.map((f) => Math.max(0, Number(mix?.[f]) || 0))
  const sum = w.reduce((s, x) => s + x, 0)
  if (!sum || !total) return Object.fromEntries(FORMATS.map((f) => [f, 0]))
  if (sum === total) return Object.fromEntries(FORMATS.map((f, i) => [f, w[i]]))
  const exact = w.map((x) => (x / sum) * total)
  const counts = exact.map(Math.floor)
  let left = total - counts.reduce((s, n) => s + n, 0)
  const order = FORMATS.map((_, i) => i).sort((a, b) => (exact[b] - counts[b]) - (exact[a] - counts[a]) || a - b)
  for (let j = 0; left > 0; j = (j + 1) % order.length, left -= 1) counts[order[j]] += 1
  return Object.fromEntries(FORMATS.map((f, i) => [f, counts[i]]))
}

export const mixTotal = (mix) => FORMATS.reduce((s, f) => s + (Number(mix?.[f]) || 0), 0)

/** "Statics 6 / Carousels 6" */
export function describeMix(mix) {
  return FORMATS.filter((f) => (mix?.[f] || 0) > 0).map((f) => `${FORMAT_PLURALS[f]} ${mix[f]}`).join(' / ') || 'No posts'
}

/** "Educate 5 / Trust 3 / ..." from the server's pillar distribution. */
export function describePillars(distribution = []) {
  return distribution.filter((d) => d.plannedCount > 0).map((d) => `${d.pillar} ${d.plannedCount}`).join(' / ')
}

/** The timezone this browser runs in (to suggest one when the profile has none). */
export function browserTimeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null } catch { return null }
}

/** "Mon 1 Feb" for a YYYY-MM-DD date, without any timezone shift. */
export function shortDate(date) {
  const [y, m, d] = String(date || '').split('-').map(Number)
  if (!y || !m || !d) return date || ''
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/** What a row's similarity flags say, in plain words. */
export function similarityText(row) {
  return (row?.similarTo || []).map((s) => (s.otherSlot !== null && s.otherSlot !== undefined
    ? `Close to post ${s.otherSlot + 1}: "${s.otherTopic}"`
    : `Close to a post on ${shortDate(s.priorDate)}: "${s.otherTopic}"`))
}

/** Split a textarea into clean lines (compliance limits). */
export const linesOf = (text) => [...new Set(String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean))]

/** "en, mr" -> ['en', 'mr'] */
export const languagesOf = (text) => [...new Set(String(text || '').split(/[\s,]+/).map((l) => l.trim().toLowerCase()).filter(Boolean))]
