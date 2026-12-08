/**
 * Brand Kit form logic (pure, no React), for Settings › Brand kit.
 *
 * One form, one Save. The form starts from the server's values; Save sends ONLY the fields the user changed.
 *
 * Merged fields (voiceNotes, whyChooseUs, aiNotes) start from `editableProfile.brandText`: the saved value, or — until the
 * user saves one — the older fields it replaces, combined by the server (backend service/brandKitMerge.js). Saving a merged
 * field, even empty, makes it the only value the AI reads; the older fields are kept but no longer used. Untouched, it is not
 * sent, so the older fields keep working exactly as before.
 */
import { linesToList, listToLines } from './businessProfile'

export const COLOR_KEYS = Object.freeze(['primaryColor', 'secondaryColor', 'accentColor'])
export const COLOR_LABELS = Object.freeze({ primaryColor: 'Primary', secondaryColor: 'Secondary', accentColor: 'Accent' })
export const MERGED_KEYS = Object.freeze(['voiceNotes', 'whyChooseUs', 'aiNotes'])
// mirror the server limits (socialBusinessProfileService / brandKitMerge MERGED_LIMITS); the server is authoritative
export const LIMITS = Object.freeze({ voiceNotes: 4000, whyChooseUs: 6000, aiNotes: 6000, tagline: 150, phrase: 100, phrases: 30 })

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

/** The form's starting values from GET /social/business-profile `editableProfile`. */
export function brandKitInitial(editable) {
  const b = editable?.brand || {}
  const t = editable?.brandText || {}
  return {
    primaryColor: b.primaryColor || '', secondaryColor: b.secondaryColor || '', accentColor: b.accentColor || '',
    fontHeading: b.fontHeading || '', fontBody: b.fontBody || '',
    tagline: b.tagline || '',
    voiceNotes: t.voiceNotes?.text || '', whyChooseUs: t.whyChooseUs?.text || '', aiNotes: t.aiNotes?.text || '',
    prohibitedPhrases: listToLines(editable?.prohibitedPhrases || []),
  }
}

/** Which merged fields are still showing the older values (never saved). */
export function unsavedMerges(editable) {
  return MERGED_KEYS.filter((k) => editable?.brandText?.[k] && !editable.brandText[k].saved && editable.brandText[k].text)
}

export const shown = (initial, edits, key) => (edits[key] !== undefined ? edits[key] : initial[key])

const norm = (v) => String(v ?? '').trim()
const sameList = (a, b) => JSON.stringify(linesToList(a)) === JSON.stringify(linesToList(b))

/** One field's error (or null): hex colours, lengths. */
export function fieldError(key, value) {
  const v = norm(value)
  if (COLOR_KEYS.includes(key)) return v && !HEX.test(v) ? 'Use a hex colour like #1A2B3C.' : null
  if (LIMITS[key] && v.length > LIMITS[key]) return `Use at most ${LIMITS[key]} characters.`
  if (key === 'prohibitedPhrases') {
    const list = linesToList(value)
    if (list.length > LIMITS.phrases) return `Add at most ${LIMITS.phrases} phrases.`
    if (list.some((p) => p.length > LIMITS.phrase)) return `Each phrase can be at most ${LIMITS.phrase} characters.`
  }
  return null
}

/**
 * The PUT body with only what changed, and per-field errors. A field with an error is left out (the rest still saves).
 *   colours / fonts / tagline / merged fields -> brand.<key> (blank -> null; a blank merged field -> '' = cleared for good)
 *   phrases to avoid                          -> prohibitedPhrases (one per line)
 */
export function brandKitPayload(initial, edits) {
  const brand = {}
  const errors = {}
  const payload = {}
  for (const key of Object.keys(edits)) {
    const value = edits[key]
    const err = fieldError(key, value)
    if (err) { errors[key] = err; continue }
    if (key === 'prohibitedPhrases') {
      if (!sameList(value, initial.prohibitedPhrases)) payload.prohibitedPhrases = linesToList(value)
      continue
    }
    if (norm(value) === norm(initial[key])) continue
    if (MERGED_KEYS.includes(key)) brand[key] = norm(value)
    else if (COLOR_KEYS.includes(key)) brand[key] = norm(value) ? norm(value).toUpperCase() : null
    else brand[key] = norm(value) || null
  }
  if (Object.keys(brand).length) payload.brand = brand
  return { payload, errors }
}

export const isDirty = (initial, edits) => Object.keys(brandKitPayload(initial, edits).payload).length > 0

/**
 * The font control for one role: what the renderer will use and why.
 *   uploaded file > a chosen font the renderer ships > the default.
 * Returns { mode: 'uploaded' | 'chosen' | 'unsupported' | 'default', family, choice } — `choice` is the <select> value.
 */
export function fontState({ name, uploadedFamily, families = [], fallback = 'Poppins' }) {
  if (uploadedFamily) return { mode: 'uploaded', family: uploadedFamily, choice: '' }
  const n = norm(name)
  if (!n) return { mode: 'default', family: fallback, choice: '' }
  const match = families.find((f) => f.toLowerCase() === n.toLowerCase())
  if (match) return { mode: 'chosen', family: match, choice: match }
  return { mode: 'unsupported', family: fallback, choice: n }
}

/** The previously saved values whose fields are gone from the Brand Kit (Business Profile owns them now). */
export function previouslySaved(editable) {
  const b = editable?.brand || {}
  const out = []
  if (norm(b.name)) out.push({ key: 'brandName', label: 'Brand name', value: norm(b.name), target: 'Business name' })
  if (norm(b.description)) out.push({ key: 'brandDescription', label: 'Brand description', value: norm(b.description), target: 'Description' })
  const others = (editable?.audience?.secondary || []).filter((x) => norm(x))
  if (others.length) out.push({ key: 'otherAudiences', label: 'Other audiences', value: others.join('; '), target: 'Who are your customers?' })
  return out
}

/**
 * The PUT body that moves a previously saved value to its Business Profile field (and clears the old one), plus the value it
 * would replace (for the confirmation) and an error when it cannot fit. `current` = { businessName, description, audience }.
 */
export function moveRequest(item, editable, current = {}) {
  if (item.key === 'brandName') {
    return { body: { overrides: { businessName: item.value.slice(0, 150) }, brand: { name: null } }, replaces: norm(current.businessName) && norm(current.businessName) !== item.value ? norm(current.businessName) : null }
  }
  if (item.key === 'brandDescription') {
    return { body: { overrides: { description: item.value }, brand: { description: null } }, replaces: norm(current.description) && norm(current.description) !== item.value ? norm(current.description) : null }
  }
  const primary = norm(editable?.audience?.primary)
  const combined = primary ? `${primary}; ${item.value}` : item.value
  if (combined.length > 500) return { error: '"Who are your customers?" can hold 500 characters. Shorten it on Business Profile first, or remove these.' }
  return { body: { audience: { primary: combined, secondary: null } }, replaces: primary || null, combined }
}

/** The PUT body that removes a previously saved value. */
export function removeRequest(item) {
  if (item.key === 'brandName') return { brand: { name: null } }
  if (item.key === 'brandDescription') return { brand: { description: null } }
  return { audience: { secondary: null } }
}

/**
 * Suggestions from a generated strategy that the user has not added yet (case-insensitive), for the user to approve.
 * `strategy` = the stored strategy document's `strategy` (goals[].goal, contentPillars[].name).
 */
export function strategySuggestions(strategy, current = { goals: '', contentPillars: '' }) {
  const have = (text) => new Set(linesToList(text).map((x) => x.toLowerCase()))
  const goals = have(current.goals)
  const pillars = have(current.contentPillars)
  const uniq = (list) => [...new Map(list.filter(Boolean).map((x) => [x.trim().toLowerCase(), x.trim()])).values()]
  return {
    goals: uniq((strategy?.goals || []).map((g) => g?.goal)).filter((g) => !goals.has(g.toLowerCase())),
    contentPillars: uniq((strategy?.contentPillars || []).map((p) => p?.name)).filter((p) => !pillars.has(p.toLowerCase())),
  }
}
