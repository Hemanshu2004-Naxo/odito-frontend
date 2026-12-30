/**
 * Business Profile form logic (pure, no React), for /app/social-media/business-profile.
 *
 * The rule this file exists for: a PREFILLED value is not an override. Each input shows the value Social AI uses now
 * (resolved by the backend: your value > Google > Places > project > website). Saving sends ONLY the fields the user
 * changed, so untouched fields keep following their source. Clearing an input, or "Reset to original", removes the
 * override (sends null) and the source value comes back.
 *
 * Audience and tone are not overrides: they are the user's own fields (audience.primary / toneOfVoice.primary, the
 * same ones the strategy reads). They have no source to fall back to.
 */
import { factText, hasValue, parseServiceArea, serviceAreaToText } from './businessProfile'

/** Business facts the user can replace for social content. `fact` picks the resolved fact; `override` is the overrides key. */
export const OVERRIDE_FIELDS = Object.freeze({
  businessName: { label: 'Business name', override: 'businessName', fact: (b) => b.name, required: true, max: 150 },
  description: { label: 'Description', override: 'description', fact: (b) => b.description, required: true, max: 1000 },
  category: { label: 'Category', override: 'category', fact: (b) => b.category, max: 150 },
  phone: { label: 'Phone', override: 'phone', fact: (b) => b.phone, max: 40 },
  website: { label: 'Website', override: 'website', fact: (b) => b.website, max: 500 },
  location: { label: 'Location', override: 'location', fact: (b) => b.location?.place, max: 300 },
  serviceArea: { label: 'Service area', override: 'serviceArea', fact: (b) => b.serviceArea, list: true, max: 300 },
})

export const USER_FIELDS = Object.freeze({
  audience: { label: 'Who are your customers?', required: true, max: 500 },
  tone: { label: 'Tone of voice', required: true, max: 200 },
})

/** Offered when the backend has no fixed list (it stores free text): one click for the common ones, Custom for the rest. */
export const TONE_OPTIONS = Object.freeze(['Friendly', 'Professional', 'Bold', 'Playful', 'Educational'])

/** The stored tone -> { choice, custom }: a stored value that is one of the options selects it; anything else is Custom. */
export function toneChoice(stored) {
  const t = (stored || '').trim()
  if (!t) return { choice: '', custom: '' }
  const option = TONE_OPTIONS.find((o) => o.toLowerCase() === t.toLowerCase())
  return option ? { choice: option, custom: '' } : { choice: 'custom', custom: t }
}

const textOf = (key, value) => (OVERRIDE_FIELDS[key]?.list ? serviceAreaToText(value) : factText(value))

/**
 * One override field as the form needs it: the text shown in the input, where it comes from, whether it is the
 * user's override, and what it would fall back to without the override ({ text, source } or null).
 */
export function fieldState(key, resolvedBusiness) {
  const fact = OVERRIDE_FIELDS[key].fact(resolvedBusiness || {})
  if (!hasValue(fact)) return { text: '', source: 'unavailable', overridden: false, original: null }
  const overridden = fact.source === 'social_override'
  const u = fact.underlying
  const original = overridden
    ? (u && u.value !== null && u.value !== undefined && u.value !== '' ? { text: textOf(key, u.value), source: u.source } : null)
    : { text: textOf(key, fact.value), source: fact.source }
  return { text: textOf(key, fact.value), source: fact.source, detail: fact.detail || null, overridden, original }
}

/** Initial (server) values for every field, keyed like the form. */
export function initialValues(resolvedProfile) {
  const b = resolvedProfile?.business || {}
  const s = resolvedProfile?.strategy || {}
  const out = {}
  for (const key of Object.keys(OVERRIDE_FIELDS)) out[key] = fieldState(key, b)
  out.audience = { text: s.audience?.primary || '' }
  out.tone = { text: s.toneOfVoice?.primary || '' }
  return out
}

/**
 * What the input shows for `key`: the user's unsaved edit, else (after a pending reset) the original value, else the
 * server value.
 */
export function shownText(key, initial, edits) {
  const e = edits[key]
  if (e === undefined) return initial[key].text
  if (e && typeof e === 'object' && e.reset) return initial[key].original?.text || ''
  return e
}

/** True when `edits` would change anything on the server. */
export function isDirty(initial, edits) {
  return Object.keys(buildSavePayload(initial, edits).payload).length > 0
}

/**
 * The PUT body for the profile fields — only what the user changed:
 *   - an override field edited to a new value   -> overrides[key] = value
 *   - an override field cleared or reset         -> overrides[key] = null (only if it IS overridden; otherwise nothing)
 *   - audience / tone changed                    -> audience.primary / toneOfVoice.primary
 * Returns { payload, errors } — errors are per field (a required field left empty with no source value to fall back to).
 */
export function buildSavePayload(initial, edits) {
  const overrides = {}
  const errors = {}
  const payload = {}
  for (const key of Object.keys(OVERRIDE_FIELDS)) {
    const e = edits[key]
    if (e === undefined) continue
    const init = initial[key]
    const cfg = OVERRIDE_FIELDS[key]
    const reset = e && typeof e === 'object' && e.reset
    const text = reset ? '' : String(e).trim()
    if (!text) {
      if (cfg.required && !init.original) { errors[key] = `${cfg.label} is required.`; continue }
      if (init.overridden) overrides[cfg.override] = null
      continue
    }
    if (text.length > cfg.max) { errors[key] = `${cfg.label} can be at most ${cfg.max} characters.`; continue }
    if (text === init.text.trim()) continue
    overrides[cfg.override] = cfg.list ? parseServiceArea(text) : text
  }
  if (Object.keys(overrides).length) payload.overrides = overrides
  for (const [key, path] of [['audience', 'audience'], ['tone', 'toneOfVoice']]) {
    const e = edits[key]
    if (e === undefined) continue
    const text = String(e).trim()
    if (text === initial[key].text.trim()) continue
    if (text.length > USER_FIELDS[key].max) { errors[key] = `${USER_FIELDS[key].label} can be at most ${USER_FIELDS[key].max} characters.`; continue }
    // clearing is allowed (saving partial progress); the field is then reported as missing, not blocked
    payload[path] = { primary: text || null }
  }
  return { payload, errors }
}

/** One field's validation message for on-blur feedback (required + length). */
export function validateField(key, initial, edits) {
  const { errors } = buildSavePayload(initial, { [key]: edits[key] })
  if (errors[key]) return errors[key]
  if ((key === 'audience' || key === 'tone') && USER_FIELDS[key].required && !shownText(key, initial, edits).trim()) {
    return key === 'audience' ? 'Add who your customers are.' : 'Choose a tone of voice.'
  }
  return null
}

/**
 * The six essentials, in order: type, name, description, audience, tone, and at least one offering of the chosen type.
 * Each: { key, label, done, href } (href jumps to the field).
 */
export function essentials(resolvedProfile) {
  const b = resolvedProfile?.business || {}
  const s = resolvedProfile?.strategy || {}
  const model = b.businessModel?.value || null
  const services = resolvedProfile?.services || []
  const products = resolvedProfile?.products || []
  const offerings = model === 'service' ? services.length : model === 'product' ? products.length : 0
  return [
    { key: 'type', label: 'business type', done: !!model, href: '#bp-business-type' },
    { key: 'name', label: 'business name', done: hasValue(b.name), href: '#bp-businessName' },
    { key: 'description', label: 'description', done: hasValue(b.description), href: '#bp-description' },
    { key: 'audience', label: 'audience', done: !!(s.audience?.primary || '').trim(), href: '#bp-audience' },
    { key: 'tone', label: 'tone', done: !!(s.toneOfVoice?.primary || '').trim(), href: '#bp-tone' },
    { key: 'offering', label: model === 'product' ? 'first product' : model === 'service' ? 'first service' : 'first service or product', done: offerings > 0, href: '#offerings' },
  ]
}

/** "Add your audience and tone to improve your posts" — the missing essentials as one sentence, or null. */
export function missingEssentialsSentence(list) {
  const missing = list.filter((e) => !e.done).map((e) => e.label)
  if (!missing.length) return null
  const joined = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`
  return `Add your ${joined} to improve your posts.`
}
