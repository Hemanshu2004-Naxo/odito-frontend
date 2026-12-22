/**
 * Pure view logic for the Weekly Tasks board and drawer. No React, no network: everything here is tested directly.
 * Field/value-key rules mirror odito_backend/src/modules/weekly_tasks/service/fields.js.
 */
export const TYPE_META = Object.freeze({
  auto: { label: 'Auto', tone: 'violet', hint: 'Odito applies it after you approve' },
  diy: { label: 'Do it yourself', tone: 'info', hint: 'Step-by-step instructions' },
  dev: { label: 'Developer', tone: 'muted', hint: 'Forward to your developer' },
})

export const STATUS_META = Object.freeze({
  suggested: { label: 'To do', tone: 'muted' },
  approved: { label: 'Approved', tone: 'info' },
  applied: { label: 'Applied', tone: 'info' },
  in_progress: { label: 'Marked done', tone: 'info' },
  verified: { label: 'Verified', tone: 'good' },
  done: { label: 'Done', tone: 'good' },
  skipped: { label: 'Skipped', tone: 'muted' },
  snoozed: { label: 'Snoozed', tone: 'muted' },
  failed: { label: 'Failed', tone: 'poor' },
  rolled_back: { label: 'Undone', tone: 'fair' },
})

export const SKIP_REASONS = Object.freeze([
  { value: 'not_relevant', label: 'Not relevant for my business' },
  { value: 'already_done', label: 'Already done another way' },
  { value: 'too_hard', label: 'Too hard right now' },
  { value: 'later', label: 'Not this month' },
  { value: 'other', label: 'Other' },
])

export const FIELD_META = Object.freeze({
  title: { label: 'Title', min: 30, max: 60 },
  meta_description: { label: 'Meta description', min: 70, max: 160 },
  image_alt: { label: 'Alt text', min: 1, max: 125 },
})

export const CATALOG_FIELDS = Object.freeze({
  'AUTO-TITLE': { fields: ['title'], optional: false },
  'AUTO-META': { fields: ['meta_description'], optional: false },
  'AUTO-CTR': { fields: ['title', 'meta_description'], optional: true },
  'AUTO-ALT': { fields: ['image_alt'], optional: false },
})
const TOOL_FIELD = { meta_title: 'title', meta_description: 'meta_description', image_alt: 'image_alt' }

const DONE = new Set(['verified', 'done'])
const HIDDEN = new Set(['skipped', 'snoozed'])
const OPEN = new Set(['suggested', 'approved', 'applied', 'in_progress', 'failed', 'rolled_back'])

/** A one-click task shown as DIY: why, worded for the site's platform (Wix writes titles and meta descriptions only). */
export function manualNote(task) {
  if (task?.fix?.platform === 'wix') {
    if (task.catalogId === 'AUTO-ALT') return { hint: 'Add it in the Wix editor', note: 'Odito cannot change image alt text on Wix. Set these yourself in the Wix editor:' }
    return { hint: 'Connect Wix to let Odito apply it', note: 'Connect Wix to let Odito apply this with one click. Until then, set these yourself in the Wix editor:' }
  }
  return { hint: 'Connect WordPress to let Odito apply it', note: 'Connect WordPress to let Odito apply this with one click. Until then, set these yourself:' }
}

export function typeMeta(task) {
  if (task?.type === 'auto' && task?.manualFallback) return { ...TYPE_META.diy, hint: manualNote(task).hint }
  return TYPE_META[task?.type] || TYPE_META.diy
}

/**
 * Board columns:
 *   thisWeek  this week's open tasks that are new this week
 *   carried   this week's open tasks carried from last week, plus last week's open tasks not carried
 *   done      verified + done
 *   hidden    skipped + snoozed
 */
export function boardColumns(current, previousOpen = []) {
  const tasks = current || []
  return {
    thisWeek: tasks.filter((t) => OPEN.has(t.status) && !t.carriedFrom),
    carried: [...tasks.filter((t) => OPEN.has(t.status) && t.carriedFrom), ...previousOpen],
    done: tasks.filter((t) => DONE.has(t.status)),
    hidden: tasks.filter((t) => HIDDEN.has(t.status)),
  }
}

/** "3 of 7 done" — verified/done count as done; applied/marked-done count as "in progress". */
export function progressOf(tasks = []) {
  const total = tasks.filter((t) => !HIDDEN.has(t.status)).length
  const done = tasks.filter((t) => DONE.has(t.status)).length
  const started = tasks.filter((t) => ['applied', 'in_progress', 'approved'].includes(t.status)).length
  return { total, done, started, percent: total ? Math.round((done / total) * 100) : 0, label: total ? `${done} of ${total} done` : 'No tasks' }
}

export function pagePath(url) {
  try { const u = new URL(url); return decodeURIComponent(u.pathname) || '/' } catch { return url || '' }
}

export function targetLabel(task) {
  const t = task?.targets || []
  const pages = t.filter((x) => x.kind === 'page')
  const images = t.filter((x) => x.kind === 'image')
  if (images.length) return `${images.length} image${images.length > 1 ? 's' : ''}`
  if (t.some((x) => x.kind === 'keyword')) return `“${t[0].keyword}”`
  if (t.some((x) => x.kind === 'review')) return `${t.length} review${t.length > 1 ? 's' : ''}`
  if (pages.length === 1) return pagePath(pages[0].url)
  if (pages.length > 1) return `${pages.length} pages`
  if (t.some((x) => x.kind === 'gbp_location')) return 'Google Business Profile'
  return ''
}

/** Impact/effort as words for screen readers and the card ("High impact · Low effort"). */
export function impactEffortLabel(score) {
  if (!score) return ''
  const word = (n) => (n >= 4 ? 'High' : n >= 3 ? 'Medium' : 'Low')
  return `${word(score.impact)} impact · ${word(score.effort)} effort`
}

/** "IST" for Asia/Kolkata, "CET" for Europe/Berlin…; falls back to the IANA name when no letters abbreviation exists. */
export function timezoneLabel(timezone) {
  if (!timezone) return ''
  for (const locale of ['en-US', 'en-IN', 'en-GB']) {
    try {
      const part = new Intl.DateTimeFormat(locale, { timeZone: timezone, timeZoneName: 'short' }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName')?.value
      if (part && !/^(GMT|UTC)[+-]/.test(part)) return part
    } catch { return timezone }
  }
  return timezone
}

export function weekRangeLabel(periodStart, periodEnd, timezone) {
  if (!periodStart || !periodEnd) return ''
  const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: timezone || 'UTC' })
  const end = new Date(new Date(periodEnd).getTime() - 1)
  return `${fmt.format(new Date(periodStart))} – ${fmt.format(end)}`
}

export function valueKey(catalogId, field, target) {
  return CATALOG_FIELDS[catalogId]?.fields.length > 1 ? `${field}:${target.url}` : target.url
}

/**
 * Editor rows for an auto task: one per target and field, with the crawled value, the live value once previewed, the
 * suggestion (and where it came from) and the linked change.
 */
export function fieldRows(task, changes = []) {
  const spec = CATALOG_FIELDS[task?.catalogId]
  if (!spec) return []
  const ev = task?.evidence?.values || {}
  const pages = new Map((ev.pages || []).map((p) => [p.url, p]))
  const images = new Map((ev.images || []).map((i) => [i.src, i]))
  const rows = []
  for (const t of (task?.targets || []).filter((x) => x.url && (x.kind === 'page' || x.kind === 'image'))) {
    for (const field of spec.fields) {
      const tool = Object.keys(TOOL_FIELD).find((k) => TOOL_FIELD[k] === field)
      const change = (changes || []).find((c) => c.tool === tool && (c.url === t.url || (t.kind === 'page' && pagePath(c.url) === pagePath(t.url)))) || null
      const key = valueKey(task.catalogId, field, t)
      const s = task?.suggestions?.[key] || null
      let crawled = null
      if (task.catalogId === 'AUTO-CTR') crawled = field === 'title' ? ev.currentTitle ?? null : ev.currentMeta ?? null
      else if (field === 'image_alt') crawled = images.get(t.url)?.altState === 'empty' ? '(empty)' : '(none)'
      else crawled = pages.get(t.url)?.currentValue ?? pages.get(t.url)?.currentTitle ?? null
      rows.push({
        key, url: t.url, field, label: FIELD_META[field].label,
        path: t.kind === 'image' ? `${pagePath(t.url).split('/').pop()} on ${pagePath(t.pageUrl || '')}` : pagePath(t.url),
        crawled, suggested: s?.value ?? '', suggestionSource: s?.source ?? null,
        change, live: change ? change.before : null, proposed: change ? change.after : null, optional: spec.optional,
      })
    }
  }
  return rows
}

/** Back-compat alias used by Step 1 code and tests. */
export const titleRows = fieldRows

export const SUGGESTION_SOURCE = Object.freeze({
  recommendation: 'From your saved recommendation',
  trimmed: 'Your current title without the brand ending',
  figcaption: 'The caption shown under the image',
  link_title: 'The title of the link around the image',
  link_text: 'The text of the link around the image',
  media_caption: 'The caption in your media library',
})

export function charCount(value) {
  return [...String(value || '').replace(/\s+/g, ' ').trim()].length
}

export function lengthTone(value, field = 'title') {
  const n = charCount(value)
  if (!n) return 'muted'
  const m = FIELD_META[field] || FIELD_META.title
  return n >= m.min && n <= m.max ? 'good' : 'poor'
}
export const titleLengthTone = (v) => lengthTone(v, 'title')

/** Which actions the drawer offers for an auto task, from its status and its changes. */
export function autoActions(task, changes = []) {
  const s = task?.status
  const list = changes || []
  const proposed = list.filter((c) => c.status === 'proposed')
  const approved = list.filter((c) => c.status === 'approved')
  const written = list.filter((c) => ['executed', 'verified'].includes(c.status))
  return {
    canPreview: !task?.manualFallback && ['suggested', 'failed', 'rolled_back', 'approved', 'applied'].includes(s),
    canApply: !task?.manualFallback && (proposed.length > 0 || approved.length > 0),
    canUndo: written.length > 0,
    proposed, approved, written,
  }
}

/** Skip / snooze are offered while a task is open and Odito has not written to the site for it. */
export function laterActions(task) {
  const s = task?.status
  return {
    canSkip: ['suggested', 'approved', 'failed', 'in_progress'].includes(s),
    canSnooze: s === 'suggested',
  }
}

/** Audit findings of the DIY page tasks, in plain words (DIY-HEADINGS, DIY-SCHEMA). */
export const FINDING_LABELS = Object.freeze({
  h1_missing: 'No main heading (H1)',
  multiple_h1_tags: 'More than one main heading (H1)',
  heading_hierarchy_skipped: 'Heading levels skip',
  schema_markup: 'No structured data on the page',
  organization_schema: 'Business details incomplete in the markup',
  breadcrumblist_schema: 'Breadcrumbs shown but no breadcrumb markup',
  logo_url_returns_200: 'Logo in the markup does not open as an image',
})

/** What each finding needs, with the audit's own numbers (H1 count, skipped levels, missing business fields). */
function findingText(code, details) {
  const d = details?.[code] || {}
  let text = FINDING_LABELS[code] || code.replaceAll('_', ' ')
  if (code === 'multiple_h1_tags' && Number.isInteger(d.h1Count)) text = `${d.h1Count} main headings (H1), keep one`
  if (code === 'heading_hierarchy_skipped' && d.skipped?.length) text = `Heading levels skip: ${d.skipped.join('; ')}`
  if (code === 'organization_schema' && d.missingFields?.length) text = `Business markup is missing: ${d.missingFields.join(', ')}`
  if (code === 'logo_url_returns_200' && d.logoUrl) text = `Logo in the markup does not open as an image: ${d.logoUrl}`
  return text
}

/**
 * The exact things a DIY site-audit task asks for, one row per image or page:
 *   DIY-ALT-TEXT  image file + page (+ a suggestion when the site already describes the image somewhere)
 *   DIY-HEADINGS / DIY-SCHEMA  page + each finding in plain words
 * Other task types return [] (their details are in the steps / evidence).
 */
export function diyTargetRows(task) {
  const v = task?.evidence?.values || {}
  if (task?.catalogId === 'DIY-ALT-TEXT') {
    return (v.images || []).map((i) => ({
      key: i.src,
      title: pagePath(i.src).split('/').filter(Boolean).pop() || pagePath(i.src),
      lines: [`On ${pagePath(i.pageUrl)}`, ...(task.suggestions?.[i.src]?.value ? [`Suggested alt text: ${task.suggestions[i.src].value}`] : [])],
      href: i.src,
    }))
  }
  if (task?.catalogId === 'DIY-HEADINGS' || task?.catalogId === 'DIY-SCHEMA') {
    return (v.pages || []).map((p) => ({
      key: p.url,
      title: pagePath(p.url),
      lines: (p.issueCodes?.length ? p.issueCodes : [p.issueCode]).filter(Boolean).map((c) => findingText(c, p.details)),
      href: p.url,
    }))
  }
  return []
}

/** Plain text a developer can act on, built from the task's own data. */
export function developerText(task) {
  const lines = [task?.explanation?.title || 'Task', '']
  if (task?.explanation?.why) lines.push(task.explanation.why, '')
  const rows = diyTargetRows(task)
  if (rows.length) {
    for (const r of rows) { lines.push(task.catalogId === 'DIY-ALT-TEXT' ? `Image: ${r.href}` : `Page: ${r.href}`); for (const l of r.lines) lines.push(`  - ${l}`) }
  } else {
    for (const p of task?.evidence?.values?.pages || []) {
      lines.push(`Page: ${p.url}`)
      for (const l of p.brokenLinks || []) lines.push(`  - ${l.url} (HTTP ${l.statusCode ?? '?'})`)
    }
  }
  if (task?.explanation?.steps?.length) { lines.push('', 'What to do:'); task.explanation.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`)) }
  return lines.join('\n').trim()
}

export function agentLink(task) {
  return task?.agent?.runId ? `/app/agent?run=${encodeURIComponent(task.agent.runId)}` : null
}

const ERRORS = {
  SITE_DAILY_LIMIT: null, SITE_WEEKLY_LIMIT: null, SITE_WRITE_LIMIT: null, // server message is specific: shown as is
  SITE_BUSY: 'Another change is being applied to this site. Try again in a moment.',
  WP_UNREACHABLE: 'WordPress could not be reached. Check the connection in Settings and try again.',
  BRIDGE_REQUIRED: 'Install or update the Odito plugin on your site to apply this task.',
  SITE_BLOCKING_ODITO: null, SITE_CLOCK_WRONG: null, RECONNECT_REQUIRED: null, PLUGIN_NOT_ACTIVE: null, PLUGIN_REFUSED: null, // server message is specific: shown as is
  WORDPRESS_NOT_CONNECTED: 'Connect WordPress to let Odito apply this task.',
  WIX_NOT_CONNECTED: null, NOT_ON_WIX: null, CONNECT_WIX: null, CHECKED_BY_CRAWL: null, // server message is specific: shown as is
  PROPOSAL_CHANGED: 'The page changed since the preview. Preview again.',
  NOTHING_APPROVED: 'Preview and approve the changes first.',
  RATE_LIMITED: 'Too many actions in a short time. Wait a moment and try again.',
  GENERATION_IN_PROGRESS: 'This week\'s plan is being created. Try again in a moment.',
  NOT_SKIPPABLE: null,
}

export function weeklyErrorMessage(error) {
  if (!error) return null
  const code = error.code || null
  if (code && ERRORS[code]) return ERRORS[code]
  return error.message || 'Something went wrong. Please try again.'
}

export function resultProblemText(r) {
  if (!r || r.ok) return null
  if (r.code === 'VALUE_REQUIRED') return 'Type a value first.'
  if (r.code === 'INVALID_VALUE') {
    const m = FIELD_META[r.field] || FIELD_META.title
    const p = r.problems || []
    if (p.includes('TOO_SHORT')) return `Too short: use ${m.min}–${m.max} characters.`
    if (p.includes('TOO_LONG')) return `Too long: use ${m.min}–${m.max} characters.`
    if (p.includes('NOT_PLAIN_TEXT')) return 'Use plain text only.'
    if (p.includes('INVALID_ALT')) return 'Use a short plain description (no file names or markup).'
    return 'This value cannot be used.'
  }
  if (r.code === 'NO_CHANGE') return 'The site already has this value.'
  if (r.code === 'PAGE_NOT_RESOLVED') return 'This page could not be found on the connected WordPress site.'
  if (r.code === 'WIX_PAGE_NOT_MATCHED') return 'Odito cannot find this page in your Wix site\'s SEO settings. Set it in the Wix editor instead.'
  if (r.code === 'NOT_CONNECTED' || r.code === 'KEY_UNREADABLE') return 'Odito could not use your Wix connection. Check it in Settings → Connected accounts → Wix.'
  if (r.code === 'IMAGE_IDENTITY_MISMATCH') return 'This image does not match a single file in your media library, so Odito will not change it.'
  if (r.code === 'ROLLBACK_CONFLICT') return 'Not undone: the value was edited after Odito changed it.'
  return r.message || 'This item could not be prepared.'
}
