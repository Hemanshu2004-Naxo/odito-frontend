/**
 * Pure view helpers for the AI agent screens: labels, tones and rules that do not need React.
 * Tones map to the reference palette tokens: good (green), fair (yellow), poor (red), info (blue), muted (grey), violet.
 */
import { LIMIT_LABELS, codeMessage } from './agentErrors'

/** What each change tool edits, and its risk (the backend's propose_* tool risk). */
export const CHANGE_TOOLS = Object.freeze({
  meta_title: { label: 'Meta title', short: 'Title', risk: 'medium', source: 'WordPress' },
  meta_description: { label: 'Meta description', short: 'Description', risk: 'medium', source: 'WordPress' },
  canonical: { label: 'Canonical URL', short: 'Canonical', risk: 'medium', source: 'WordPress' },
  faq_schema: { label: 'FAQ schema', short: 'FAQ schema', risk: 'medium', source: 'WordPress' },
  image_alt: { label: 'Image alt text', short: 'Alt text', risk: 'low', source: 'WordPress' },
  breadcrumb_schema: { label: 'Breadcrumb schema (whole site)', short: 'Breadcrumbs', risk: 'medium', source: 'WordPress', scope: 'site' },
  organization_schema: { label: 'Organization schema (whole site)', short: 'Organization schema', risk: 'medium', source: 'WordPress', scope: 'site' },
  wix_homepage_seo: { label: 'SEO title and meta description', short: 'SEO title and description', risk: 'medium', source: 'Wix' },
  wix_page_seo: { label: 'SEO title and meta description', short: 'SEO title and description', risk: 'medium', source: 'Wix' },
})

/** A Wix SEO change: the homepage (wix_homepage_seo) or any other Wix page (wix_page_seo). before/after are { title, description, ... }. */
export const isWixChange = (change) => change?.tool === 'wix_homepage_seo' || change?.tool === 'wix_page_seo'

/** Every field a Wix change can set; canonical / noindex / nofollow on the homepage only. */
export const WIX_FIELDS = Object.freeze(['title', 'description', 'canonical', 'noindex', 'nofollow'])
const WIX_FIELD_WORD = Object.freeze({ title: 'SEO title', description: 'meta description', canonical: 'canonical URL', noindex: 'noindex setting', nofollow: 'nofollow setting' })
const WIX_FIELD_LABEL = Object.freeze({ title: 'SEO title', description: 'Meta description', canonical: 'Canonical URL', noindex: 'Noindex', nofollow: 'Nofollow' })
const joinWords = (list) => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)

/** The fields a Wix change sets (older homepage changes carried no list: both). */
export function wixChangedFields(change) {
  const c = change?.after?.changed
  return Array.isArray(c) && c.length ? c.filter((f) => WIX_FIELDS.includes(f)) : ['title', 'description']
}
/** "homepage" or "page", and "title" / "meta description" / "title and meta description" / "canonical URL" ... for the messages. */
export function wixWords(change) {
  const fields = wixChangedFields(change)
  const values = fields.length === 2 && fields.includes('title') && fields.includes('description')
    ? 'title and meta description'
    : joinWords(fields.map((f) => WIX_FIELD_WORD[f]))
  return { page: change?.tool === 'wix_page_seo' ? 'page' : 'homepage', values, fields, indexing: fields.some((f) => ['canonical', 'noindex', 'nofollow'].includes(f)) }
}
/** Label of one Wix field ("Canonical URL"). */
export const wixFieldLabel = (field) => WIX_FIELD_LABEL[field] || field

/** How one field of a Wix change's before/after reads to a person. */
export function wixFieldText(field, value) {
  if (!value || typeof value !== 'object') return null
  if (field === 'noindex') return typeof value.noindex === 'boolean' ? (value.noindex ? 'On: asks search engines not to show the page' : 'Off: the page can appear in search results') : null
  if (field === 'nofollow') return typeof value.nofollow === 'boolean' ? (value.nofollow ? 'On: asks search engines not to follow its links' : 'Off: search engines follow its links') : null
  if (field === 'canonical') {
    if (value.canonicalMode === 'default' && !value.canonical) return "Wix's default canonical URL"
    if (!value.canonical) return null
    return value.canonicalSource === 'inherited' ? `${value.canonical} (Wix default)` : value.canonical
  }
  const v = value[field]
  return v === null || v === undefined || v === '' ? null : String(v)
}

/** Does this change turn noindex ON (the homepage would leave search results)? */
export const wixTurnsNoindexOn = (change) => wixChangedFields(change).includes('noindex') && change?.after?.noindex === true && change?.before?.noindex !== true
export const NOINDEX_WARNING = 'This asks search engines to remove your homepage from search results.'

/** The fields a verification found still old / blocked by an X-Robots-Tag header (per-field verification). */
function liveFieldsIn(live, state) {
  return (Array.isArray(live?.fields) ? live.fields : []).filter((f) => f.state === state).map((f) => WIX_FIELD_WORD[f.field] || f.field)
}

/**
 * What the public page showed for a Wix change (verification.live.state). Each state is reported on its own:
 * live = the new value(s) seen; pending = published, but the public page still shows the old values (cache/publish
 * delay); draft_only = Wix saved the draft but did not publish; mismatch = the page shows something else; unreadable.
 */
export function wixLiveOutcome(change) {
  const live = change?.verification?.live
  const code = change?.error?.code
  const { page, values } = wixWords(change)
  if (change?.status === 'verified') return { tone: 'good', kind: 'live', text: `Live and verified: the public ${page} shows the new ${values}.` }
  if (code === 'DRAFT_SAVED_NOT_PUBLISHED' || live?.state === 'draft_only') {
    return { tone: 'fair', kind: 'draft_only', text: `Saved as a Wix draft only, not published: the live ${page} is unchanged. Publish the site in Wix, then check again.` }
  }
  if (live?.state === 'pending') {
    const old = liveFieldsIn(live, 'pending')
    const done = liveFieldsIn(live, 'live')
    if (old.length && done.length) return { tone: 'fair', kind: 'delay', text: `Pending verification: the public ${page} shows the new ${joinWords(done)} but still the old ${joinWords(old)} (Wix or CDN cache). Check again in a minute.` }
    return { tone: 'fair', kind: 'delay', text: `Pending verification: saved and published in Wix, but the public ${page} still shows the old values (Wix or CDN cache). Check again in a minute.` }
  }
  if (live?.state === 'mismatch') {
    const header = live?.observed?.xRobotsTag
    if (liveFieldsIn(live, 'header').length) {
      return { tone: 'poor', kind: 'mismatch', text: `Saved in Wix, but the server still sends an X-Robots-Tag header${header ? ` ("${header}")` : ''} that overrides the robots tag. Wix SEO tags cannot change this header.` }
    }
    return { tone: 'poor', kind: 'mismatch', text: `Saved in Wix, but the public ${page} shows a different ${values} than the one approved. Check the page in Wix.` }
  }
  if (live?.state === 'unreadable') return { tone: 'fair', kind: 'delay', text: `Saved in Wix, but Odito could not read the public ${page} to confirm it. Check again shortly.` }
  return { tone: 'fair', kind: 'delay', text: `Saved in Wix, not verified on the public ${page} yet. Check again shortly.` }
}

/** Wix failure codes whose server message is the specific explanation (which permission, which tag conflicts). */
const WIX_SERVER_MESSAGE_CODES = Object.freeze(['DRAFT_LIVE_CONFLICT', 'RECONCILE_INCOMPLETE', 'WIX_PERMISSION_DENIED', 'WIX_UNAUTHORIZED', 'PUBLIC_PAGE_UNREADABLE'])

function wixOutcome(change) {
  const code = change.error?.code
  if (['verified', 'executed'].includes(change.status)) return wixLiveOutcome(change)
  if (change.status === 'failed') {
    if (code === 'LIVE_VALUE_CHANGED') {
      const { page } = wixWords(change)
      return { tone: 'poor', kind: 'changed', text: `The ${page}'s SEO tags were changed in Wix after this preview, so nothing was written. Review the updated values and submit the change again.` }
    }
    const text = WIX_SERVER_MESSAGE_CODES.includes(code) && change.error?.message
      ? change.error.message
      : codeMessage(code, change.error?.message || 'The change could not be applied.')
    return { tone: 'poor', kind: code === 'WIX_PERMISSION_DENIED' || code === 'WIX_UNAUTHORIZED' ? 'permission' : 'failed', text: /nothing was (changed|written)/i.test(text) ? text : `${text} Nothing was changed.` }
  }
  if (change.status === 'rolled_back' && !change.reapply?.error) {
    const rb = change.rollback?.error
    const { page, values } = wixWords(change)
    if (rb?.code === 'UNDO_NOT_LIVE_YET') return { tone: 'fair', kind: 'delay', text: `Undone in Wix, but the public ${page} still shows the new values (cache). Check again in a minute.` }
    if (rb) return { tone: 'fair', kind: 'delay', text: `Undone in Wix, not confirmed on the public ${page}: ${rb.message || codeMessage(rb.code, '')}` }
    const fields = wixChangedFields(change)
    return { tone: 'good', kind: 'live', text: values === 'title and meta description' ? `Undone: the previous title and description are back on the live ${page}.` : fields.length > 1 ? `Undone: the previous ${values} are back on the live ${page}.` : `Undone: the previous ${values} is back on the live ${page}.` }
  }
  return null
}
export const changeToolMeta = (tool) => CHANGE_TOOLS[tool] || { label: tool || 'Change', short: tool || 'Change', risk: 'medium', source: 'WordPress' }

/** changeToolMeta for one change: a Wix change that sets only one field is labelled by that field. */
export function changeMeta(change) {
  const meta = changeToolMeta(change?.tool)
  if (!isWixChange(change)) return meta
  const fields = wixChangedFields(change)
  if (fields.length === 1) {
    const label = wixFieldLabel(fields[0])
    // Noindex can take the homepage out of search results: high risk, like canonicals.
    return { ...meta, label, short: label, ...(fields[0] === 'noindex' && change?.after?.noindex === true ? { risk: 'high' } : {}) }
  }
  if (fields.some((f) => !['title', 'description'].includes(f))) {
    return { ...meta, label: 'SEO settings', short: 'SEO settings', ...(wixTurnsNoindexOn(change) ? { risk: 'high' } : {}) }
  }
  return meta
}

/** How these changes reach the site, for confirm texts: Wix changes go through the Wix connection, the rest through the Odito plugin. */
export function writeVia(changes = []) {
  const list = Array.isArray(changes) ? changes : [changes]
  const wix = list.filter(isWixChange).length
  if (wix && wix === list.length) return 'through your Wix connection'
  if (wix) return 'through the Odito plugin (WordPress) or your Wix connection'
  return 'through the Odito plugin'
}

/** valueText for one of a change's values: a Wix change shows only the field(s) it sets. */
/**
 * The site-wide breadcrumb switch as people read it: "Off", or every page with the exact trail it gets (what the owner
 * approves). Paths only, the trail as "Home › Blog › Post".
 */
export function breadcrumbValueText(value) {
  if (!value || value.enabled !== true) return 'Off: Odito adds no breadcrumb schema'
  const pages = Array.isArray(value.pages) ? value.pages : []
  const path = (u) => { try { return new URL(u).pathname || '/' } catch { return u } }
  const lines = pages.map((p) => `${path(p.url)}: ${(p.trail || []).map((i) => i.name).join(' › ')}`)
  return [`On for ${pages.length} page${pages.length === 1 ? '' : 's'} (one change for the whole site):`, ...lines].join('\n')
}

/**
 * The exact BreadcrumbList JSON-LD the Odito SEO Bridge (1.11.0, Breadcrumbs::node) outputs for one previewed page:
 * same @id, positions from 1, every item with its URL. Pretty-printed for people to read before they approve.
 */
export function breadcrumbJsonLd(trail) {
  const items = (Array.isArray(trail) ? trail : []).filter((i) => i && typeof i.name === 'string' && typeof i.url === 'string')
  if (items.length < 2) return null
  const last = items[items.length - 1].url.replace(/\/+$/, '')
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    '@id': `${last}/#odito-breadcrumb`,
    itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.name, item: i.url })),
  }, null, 2)
}

/** Schema a change would publish, one block per page: [{ label, code }] (empty when the change is not schema). */
export function changeSchemaBlocks(change) {
  if (change?.tool !== 'breadcrumb_schema' || change?.after?.enabled !== true) return []
  const path = (u) => { try { return new URL(u).pathname || '/' } catch { return u } }
  return (Array.isArray(change.after.pages) ? change.after.pages : [])
    .map((p) => ({ label: path(p.url), code: breadcrumbJsonLd(p.trail) }))
    .filter((b) => b.code)
}

const ORG_FIELD_LABELS = Object.freeze({ kind: 'Site represents', localSeo: 'Rank Math Local SEO module', name: 'Organization name', logo: 'Logo', type: 'Business type', address: 'Business address' })
const ORG_SWITCH_WORDS = Object.freeze({ company: 'Company', person: 'Person', on: 'On', off: 'Off' })
/** A readable address from the stored wire value (canonical JSON of the PostalAddress fields), or the text as stored. */
function orgAddressText(wire) {
  if (!wire) return ''
  try { return Object.values(JSON.parse(wire)).filter(Boolean).join(', ') } catch { return String(wire) }
}
/**
 * The Organization settings a change writes, as people read them: only the fields it changes (`change.after` vs
 * `change.before`), e.g. "Business address: 12 MG Road, Ahmedabad". `value` is the side to show (before or after).
 */
export function organizationValueText(change, value) {
  const from = change?.before?.values || {}; const to = change?.after?.values || {}
  // A field the change does not carry (older changes have no kind / localSeo) is not a change.
  const fields = Object.keys(ORG_FIELD_LABELS).filter((f) => to[f] !== undefined && String(from[f] ?? '') !== String(to[f] ?? ''))
  const v = value?.values || {}
  const lines = fields.map((f) => {
    const text = f === 'address' ? (value === change?.after && change?.after?.labels?.address) || orgAddressText(v[f])
      : f === 'kind' || f === 'localSeo' ? ORG_SWITCH_WORDS[v[f]] || String(v[f] ?? '') : String(v[f] ?? '')
    return `${ORG_FIELD_LABELS[f]}: ${text || '(empty)'}`
  })
  return lines.join('\n') || '(no change)'
}

/** Person -> Company: changes how Google identifies the whole site, so the approval needs its own explicit tick. */
export function isIdentityChange(change) {
  return change?.tool === 'organization_schema' && (change?.after?.identityChange === true || (change?.after?.values?.kind === 'company' && change?.before?.values?.kind === 'person'))
}

export const IDENTITY_CHANGE_WARNING = 'This switches your site from a Person to a Company in Rank Math. Google will identify the whole site as this organization (name, logo and address), not as a person. Only approve it if the site represents a business.'

export function changeValueText(change, value) {
  if (change?.tool === 'breadcrumb_schema') return breadcrumbValueText(value)
  if (change?.tool === 'organization_schema') return organizationValueText(change, value)
  if (!isWixChange(change) || !value || typeof value !== 'object' || Array.isArray(value)) return valueText(value)
  const fields = wixChangedFields(change)
  if (fields.length === 1) return wixFieldText(fields[0], value)
  if (fields.every((f) => f === 'title' || f === 'description')) return valueText(value)
  return fields.map((f) => `${wixFieldLabel(f)}: ${wixFieldText(f, value) ?? '(none)'}`).join('\n')
}

/** Agent tool names as people read them (the work log). */
export const AGENT_TOOL_LABELS = Object.freeze({
  read_issues: { label: 'Read SEO issues', source: 'Odito audit' },
  read_page_seo: { label: 'Read page SEO', source: 'WordPress' },
  read_crawled_page: { label: 'Read the page', source: 'Odito crawl' },
  suggest_change: { label: 'Prepared a change for you', source: 'Agent' },
  read_search_console: { label: 'Read Search Console', source: 'Search Console' },
  read_index_status: { label: 'Check Google indexing', source: 'Search Console' },
  read_reviews: { label: 'Read reviews', source: 'Business Profile' },
  propose_meta_title: { label: 'Propose a meta title', source: 'WordPress' },
  propose_meta_description: { label: 'Propose a meta description', source: 'WordPress' },
  propose_canonical: { label: 'Propose a canonical URL', source: 'WordPress' },
  propose_faq_schema: { label: 'Propose FAQ schema', source: 'WordPress' },
  breadcrumb_fix_preview: { label: 'Checked breadcrumb schema', source: 'WordPress' },
  propose_breadcrumb_schema: { label: 'Proposed breadcrumb schema', source: 'WordPress' },
  organization_fix_preview: { label: 'Checked Organization schema', source: 'WordPress' },
  propose_organization_schema: { label: 'Proposed Organization schema', source: 'WordPress' },
  propose_image_alt: { label: 'Propose image alt text', source: 'WordPress' },
  draft_review_reply: { label: 'Draft a review reply', source: 'Business Profile' },
  list_datasets: { label: 'Checked which Odito data is available', source: 'Odito data' },
  query_dataset: { label: 'Read Odito data', source: 'Odito data' },
  summarize_dataset: { label: 'Summarised Odito data', source: 'Odito data' },
})
/**
 * Chat "thinking" line (ChatGPT/Claude style): ONE short word for what the agent is doing right now, never tool names.
 *   Thinking   — the model is working (no tool running)
 *   Checking   — a read tool is fetching data
 *   Analyzing  — a summarize tool is adding up numbers
 *   Generating — a propose/draft tool is writing a change or reply
 */
export function agentPhase(toolName) {
  const n = String(toolName || '')
  if (!n) return 'Thinking'
  if (n.startsWith('propose_') || n.startsWith('draft_')) return 'Generating'
  if (n.startsWith('summarize_')) return 'Analyzing'
  return 'Checking'
}

/** Past-tense, plain line for a finished step in the collapsed "Thought for …" details. */
export function agentStepDone(toolName) {
  const p = agentPhase(toolName)
  if (p === 'Generating') return toolName?.startsWith('draft_') ? 'Drafted a reply' : 'Generated a proposal'
  if (p === 'Analyzing') return 'Analyzed the numbers'
  return 'Checked your data'
}

/** "Thought for 18s" (done) — the collapsed header after a run. */
export function thoughtLabel(run) {
  const ms = run?.startedAt && run?.finishedAt ? new Date(run.finishedAt) - new Date(run.startedAt) : NaN
  if (!Number.isFinite(ms) || ms < 0) return 'Thought it through'
  const s = Math.max(1, Math.round(ms / 1000))
  return s < 90 ? `Thought for ${s}s` : `Thought for ${Math.round(s / 60)} min`
}

export const agentToolLabel = (name) => AGENT_TOOL_LABELS[name] || { label: name ? String(name).replace(/_/g, ' ') : 'Step', source: 'Agent' }

const CHANGE_STATUS = Object.freeze({
  proposed: { label: 'Needs your OK', tone: 'fair' },
  approved: { label: 'Approved', tone: 'info' },
  executing: { label: 'Applying', tone: 'info', busy: true },
  executed: { label: 'Applied, not verified', tone: 'fair' },
  verified: { label: 'Applied and verified', tone: 'good' },
  failed: { label: 'Failed', tone: 'poor' },
  apply_uncertain: { label: 'Outcome unknown', tone: 'poor' },
  rejected: { label: 'Rejected', tone: 'muted' },
  expired: { label: 'Expired', tone: 'muted' },
  rolling_back: { label: 'Undoing', tone: 'info', busy: true },
  rolled_back: { label: 'Undone', tone: 'muted' },
  rollback_conflict: { label: 'Undo stopped', tone: 'poor' },
})
export const changeStatusView = (status) => CHANGE_STATUS[status] || { label: status || 'Unknown', tone: 'muted' }

/** The outcome message shown on a card after approve or undo. */
/** The site-wide breadcrumb change: verified on every page, or turned back off automatically with the pages that failed. */
export function breadcrumbOutcome(change) {
  const pages = Array.isArray(change?.after?.pages) ? change.after.pages.length : 0
  const path = (u) => { try { return new URL(u).pathname || '/' } catch { return u } }
  const failed = Array.isArray(change?.verification?.live?.failed) ? change.verification.live.failed : []
  const auto = (change?.history || []).some((h) => h.code === 'AUTO_ROLLBACK')
  if (change?.status === 'verified') return { tone: 'good', text: `Applied and verified: ${pages === 1 ? 'the page shows' : `all ${pages} pages show`} exactly one BreadcrumbList with the previewed trail.` }
  if (change?.status === 'rolled_back' && auto) {
    const why = failed.slice(0, 3).map((f) => `${path(f.url)}: ${(f.reasons || [])[0] || 'not verified'}`).join(' ')
    return { tone: 'poor', text: `Turned back off automatically: ${failed.length || 'a'} page${failed.length === 1 ? '' : 's'} did not show exactly one correct trail after the change. ${why}`.trim() }
  }
  return null
}

export function changeOutcome(change) {
  if (!change) return null
  const code = change.error?.code
  if (isWixChange(change)) { const wix = wixOutcome(change); if (wix) return wix }
  if (change.tool === 'breadcrumb_schema') { const b = breadcrumbOutcome(change); if (b) return b }
  switch (change.status) {
    case 'verified': return { tone: 'good', text: 'Applied and verified: the live page now shows the new value.' }
    case 'executed': return { tone: 'fair', text: 'Applied, but the live page could not be confirmed yet. Check the page; it will be re-checked.' }
    case 'failed': return { tone: 'poor', text: codeMessage(code, change.error?.message || 'The change could not be applied. Nothing was changed.') }
    case 'apply_uncertain': return { tone: 'poor', text: 'The site did not confirm whether the change was saved. Odito will check the live page; do not approve it again until it shows Applied or Failed.' }
    case 'rolled_back': return change.reapply?.error
      ? { tone: 'poor', text: `Reapply stopped: ${codeMessage(change.reapply.error.code, change.reapply.error.message || 'the change could not be put back. Nothing was changed.')}` }
      : { tone: 'good', text: 'Undone: the original value is back on the page.' }
    case 'rollback_conflict': return { tone: 'poor', text: codeMessage('ROLLBACK_CONFLICT') }
    case 'rejected': return { tone: 'muted', text: 'Rejected. Nothing was changed.' }
    case 'expired': return { tone: 'muted', text: 'This proposal expired. Nothing was changed.' }
    default: return null
  }
}

export const UNDOABLE = Object.freeze(['verified', 'executed'])
export const canUndo = (change) => UNDOABLE.includes(change?.status)
/** Only an undone change can be put back (the server re-checks the live value first). */
export const canReapply = (change) => change?.status === 'rolled_back'
export const isOpenProposal = (change) => change?.status === 'proposed'

/** A stored before/after value as display text. FAQ pairs become "Q: … / A: …" lines. */
export function valueText(value) {
  if (value === null || value === undefined || value === '') return null
  if (Array.isArray(value)) return value.map((p) => `Q: ${p?.question ?? ''}\nA: ${p?.answer ?? ''}`).join('\n\n')
  if (typeof value === 'object' && ('title' in value || 'description' in value)) return `Title: ${value.title ?? '(none)'}
Description: ${value.description ?? '(none)'}`
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/**
 * Bulk approve is allowed only for open proposals that are LOW risk, do not need human review, and all share one risk
 * level. Returns { allowed, ids, reason }.
 */
export function bulkApproval(changes = []) {
  const open = changes.filter(isOpenProposal)
  const eligible = open.filter((c) => changeToolMeta(c.tool).risk === 'low' && c.review?.humanRequired !== true)
  if (eligible.length < 2) return { allowed: false, ids: [], reason: 'Bulk approval needs at least two low-risk changes that do not need a human review.' }
  return { allowed: true, ids: eligible.map((c) => c.id), reason: null }
}

/** Risk groups that get an "Approve all" button. High risk (canonicals) stays one at a time. */
export const BATCH_RISKS = Object.freeze(['low', 'medium'])

/**
 * What "Approve all" in one risk group publishes: open proposals that need no human review, ONE per target (page or
 * image) and field — the first in the list. Further proposals for the same target and field are left for the owner to
 * choose between (publishing both would write the field twice).
 * @returns {{ ready: object[], duplicates: object[] }}
 */
export function batchApprovalList(rows = []) {
  const seen = new Set(); const ready = []; const duplicates = []
  for (const c of rows) {
    if (c.status !== 'proposed' || c.review?.humanRequired === true) continue
    const key = [c.tool, c.target?.url || '', c.target?.id ?? '', c.target?.field || ''].join('|')
    if (seen.has(key)) duplicates.push(c); else { seen.add(key); ready.push(c) }
  }
  return { ready, duplicates }
}

/** Right-panel task progress: done = applied/verified, rejected, expired or undone (no longer waiting). */
export function taskProgress(changes = []) {
  const settled = new Set(['verified', 'executed', 'rejected', 'expired', 'rolled_back'])
  const done = changes.filter((c) => settled.has(c.status)).length
  return { done, total: changes.length, pct: changes.length ? Math.round((done / changes.length) * 100) : 0 }
}

export const ACTIVE_RUN = Object.freeze(['queued', 'running'])
export const isActiveRun = (run) => ACTIVE_RUN.includes(run?.status)

/** A run's state for the banner: { label, tone, message }. */
export function runStatusView(run) {
  if (!run) return null
  const reason = run.stopReason
  switch (run.status) {
    case 'queued': return { label: 'Starting', tone: 'info', busy: true, message: 'The agent is starting.' }
    case 'running': return { label: 'Working', tone: 'info', busy: true, message: 'The agent is reading your site and preparing proposals.' }
    case 'completed': return { label: 'Finished', tone: 'good', message: 'The agent finished. Review its proposals below.' }
    case 'cancelled': return { label: 'Cancelled', tone: 'muted', message: 'You cancelled this run. Any proposals it made are kept and still need your OK.' }
    case 'interrupted': return { label: 'Interrupted', tone: 'poor', message: 'This run was interrupted (the server restarted). Its proposals so far are kept; start a new run to continue.' }
    // Cost controls: a run cut short by its step cap, or by asking for the same thing twice, is "Partial".
    case 'limit_reached':
      if (reason === 'max_steps' || reason === 'repeat_tool_call') return { label: 'Partial', tone: 'fair', message: 'The run stopped early to keep it short. Its proposals so far are kept; ask the agent to continue.' }
      return { label: 'Stopped at a limit', tone: 'fair', message: `The run stopped at ${LIMIT_LABELS[reason] || 'a limit'}. Its proposals so far are kept.` }
    // The server found a missing connection before calling the AI: its answer (the steps to fix it) shows as the reply.
    case 'blocked': return { label: 'Blocked', tone: 'fair', message: 'The agent needs a connection before it can do this. Follow the steps in its reply, then run this again.' }
    case 'failed': {
      if (reason === 'refusal') return { label: 'Failed', tone: 'poor', message: 'The AI model declined to continue this task.' }
      return { label: 'Failed', tone: 'poor', message: codeMessage(run.error?.code, 'The run failed. Try again in a moment.') }
    }
    default: return { label: run.status || 'Unknown', tone: 'muted', message: '' }
  }
}

/** One work-log line from a stored step or a live step event. */
export function stepLine(step) {
  const tool = agentToolLabel(step.toolName)
  if (step.type === 'model_text') return { kind: 'text', tone: 'info', source: 'Agent', text: step.contentPreview || '' }
  if (step.type === 'error') return { kind: 'error', tone: 'poor', source: 'Agent', text: codeMessage(step.resultCode, 'Something went wrong in this step.') }
  if (step.type === 'tool_use') return { kind: 'tool', tone: 'info', source: tool.source, text: tool.label, pending: true }
  const ok = !step.isError
  return { kind: 'result', tone: ok ? 'good' : 'poor', source: tool.source, text: ok ? tool.label : `${tool.label}: ${codeMessage(step.resultCode, 'refused')}` }
}

/** Format an ISO date for cards ("27 Nov, 14:05"). */
export function shortDate(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

/** Page path for display ("https://site/a/b" -> "/a/b"). */
export function pagePath(url) {
  try { const u = new URL(url); return `${u.pathname}${u.search}` || '/' } catch { return url || '' }
}

/* ------------------------------------------------------------------------------------------------------------------
 * Design v2 (frames Agent / AgentConvo / AgentAsk / AgentApprovals / AgentChanges / AgentSettings / AgentStates).
 * ---------------------------------------------------------------------------------------------------------------- */

/** Risk groups for Approvals (risk comes from the tool, same as the backend's propose_* risk). */
export const RISK_GROUPS = Object.freeze({
  low: { label: 'Low risk', text: 'Alt text only. Easy to undo, no effect on rankings if wrong.', tone: 'good', accent: 'var(--good)' },
  medium: { label: 'Medium risk', text: 'Changes what Google shows in results. Check the wording.', tone: 'fair', accent: 'var(--fair)' },
  high: { label: 'High risk', text: 'Can remove a page from Google if wrong. Approve one at a time.', tone: 'poor', accent: 'var(--poor)' },
})
export const changeRisk = (change) => changeToolMeta(change?.tool).risk

/** A proposal whose approval was refused because the live page changed (design "Blocked"). */
export const BLOCKED_CODES = Object.freeze(['LIVE_VALUE_CHANGED', 'PROPOSAL_CHANGED'])
export const isBlocked = (change) => change?.status === 'failed' && BLOCKED_CODES.includes(change?.error?.code)

/** The chat title for a run (history rail and conversation header). */
export function runTitle(run) {
  if (run?.task?.kind === 'custom' && run.task.text) return run.task.text
  return 'Fix my most important SEO issues'
}

/** What the owner asked, as shown in their message bubble. */
export function taskText(task) {
  if (task?.kind === 'custom') return task.text
  return `Fix my most important SEO issues${task?.maxProposals ? ` (up to ${task.maxProposals} changes)` : ''}.`
}

/** "Fix · waiting for your OK" meta line + the short status shown under a chat in the rail. */
export function runMeta(run, openCount = 0) {
  const kind = run?.task?.kind === 'custom' ? 'Request' : 'Fix'
  if (isActiveRun(run)) return { meta: `${kind} · working`, short: 'Working…', tone: 'info' }
  if (openCount > 0) return { meta: `${kind} · waiting for your OK`, short: 'Waiting for your OK', tone: 'fair' }
  if (run?.status === 'completed') return { meta: `${kind} · done`, short: 'Done', tone: 'good' }
  const v = runStatusView(run)
  return { meta: `${kind} · ${String(v?.label || '').toLowerCase()}`, short: v?.label || '', tone: v?.tone || 'muted' }
}

/** Group runs for the rail: Today / Yesterday / Last 7 days / Older (by createdAt, local time). */
export function groupRunsByDay(runs = [], now = new Date()) {
  const start = new Date(now); start.setHours(0, 0, 0, 0)
  const day = 24 * 60 * 60 * 1000
  const groups = [['Today', []], ['Yesterday', []], ['Last 7 days', []], ['Older', []]]
  for (const r of runs) {
    const t = new Date(r.createdAt).getTime()
    const s = start.getTime()
    const i = Number.isNaN(t) ? 3 : t >= s ? 0 : t >= s - day ? 1 : t >= s - 6 * day ? 2 : 3
    groups[i][1].push(r)
  }
  return groups.filter(([, list]) => list.length).map(([label, items]) => ({ label, items }))
}

/** "Worked for 18 seconds · 3 steps" from the run's start/finish and the number of tool steps. */
export function workedLabel(run, stepCount) {
  const steps = `${stepCount} step${stepCount === 1 ? '' : 's'}`
  if (isActiveRun(run)) return `Working · ${steps} so far`
  const ms = run?.startedAt && run?.finishedAt ? new Date(run.finishedAt) - new Date(run.startedAt) : NaN
  if (!Number.isFinite(ms) || ms < 0) return steps
  const s = Math.max(1, Math.round(ms / 1000))
  const took = s < 90 ? `${s} second${s === 1 ? '' : 's'}` : `${Math.round(s / 60)} minutes`
  return `Worked for ${took} · ${steps}`
}

/** Greeting for the chat home. */
export function greeting(now = new Date()) {
  const h = now.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/** Suggestion tags (design: Needs your OK / Read only / Draft only / Doctor review -> Human review). */
export const SUGGESTION_TAGS = Object.freeze({
  ok: { label: 'Needs your OK', tone: 'fair' },
  read: { label: 'Read only', tone: 'muted' },
  draft: { label: 'Draft only', tone: 'violet' },
  review: { label: 'Human review', tone: 'poor' },
})

/**
 * Home suggestions by category. Only things the agent's v1 tools can do: read issues / page SEO / Search Console /
 * indexing / reviews; propose meta title, description, canonical, FAQ schema, image alt; draft review replies.
 * `kind: 'fix_issues'` is the server-written fix task; everything else is a custom request with `prompt`.
 */
export const SUGGESTION_CATEGORIES = Object.freeze([
  { key: 'fix', label: 'Fix issues', tone: 'poor', items: [
    { title: 'Fix my most important SEO issues', text: 'Reads your open audit issues and proposes fixes', tag: 'ok', kind: 'fix_issues' },
    { title: 'Add missing alt text to images', text: 'Helps Google Images and screen readers', tag: 'ok', prompt: 'Find images that are missing alt text on my pages and propose alt text for them.' },
    { title: 'Fix titles that get cut off in Google', text: 'Meta titles that are too long or missing', tag: 'ok', prompt: 'Find meta titles that are too long, too short or missing and propose better ones.' },
    { title: 'Write missing meta descriptions', text: 'Pages Google shows without a description', tag: 'ok', prompt: 'Find pages with a missing or poor meta description and propose new descriptions.' },
    { title: 'Fix missing canonical tags', text: 'Stops Google seeing duplicate pages', tag: 'ok', prompt: 'Find pages with a missing or wrong canonical URL and propose the right canonical.' },
    { title: 'Add FAQ schema to pages with Q&A', text: 'Only from questions already on the page', tag: 'review', prompt: 'Find pages that already show questions and answers and propose FAQ schema for them.' },
  ] },
  { key: 'report', label: 'Summaries', tone: 'info', items: [
    { title: 'Search Console summary, last 28 days', text: 'Clicks, top queries and top pages', tag: 'read', prompt: 'Summarise my Search Console performance for the last 28 days: clicks, impressions, top queries and top pages.' },
    { title: 'Summary of my open SEO issues', text: 'What is wrong, grouped by how much it matters', tag: 'read', prompt: 'Summarise my open SEO issues in plain language, grouped by how much they matter.' },
    { title: 'Google reviews summary', text: 'Ratings, themes and reviews without a reply', tag: 'read', prompt: 'Summarise my recent Google reviews: ratings, common themes and which reviews have no reply yet.' },
  ] },
  { key: 'ask', label: 'Ask & analyse', tone: 'violet', items: [
    { title: 'Which keywords are on page 1?', text: 'From your tracked and organic keywords', tag: 'read', prompt: 'Which of my keywords are ranking on the first page of Google?' },
    { title: 'How many backlinks do I have?', text: 'And which sites link to me most', tag: 'read', prompt: 'How many backlinks do I have, and which domains link to me the most?' },
    { title: 'What accessibility errors are most common?', text: 'From the latest site audit', tag: 'read', prompt: 'What accessibility errors are most common on my site, and on which pages?' },
    { title: 'Are my important pages indexed?', text: 'Checks Google indexing for your top pages', tag: 'read', prompt: 'Check whether my most important pages are indexed by Google and tell me which are not.' },
    { title: 'Which pages get the most clicks?', text: 'From Search Console', tag: 'read', prompt: 'Which of my pages get the most clicks from Google, and which queries bring them?' },
    { title: 'Which queries almost reach page 1?', text: 'Many impressions but few clicks', tag: 'read', prompt: 'Which Search Console queries have many impressions but few clicks, or an average position between 8 and 20?' },
  ] },
  { key: 'grow', label: 'Grow', tone: 'good', items: [
    { title: 'What should I fix first this week?', text: 'A short priority list with the biggest wins', tag: 'read', prompt: 'What should I fix first this week? Give me a short priority list based on my open issues and Search Console data.' },
    { title: 'Draft replies to new Google reviews', text: 'You check and post them yourself', tag: 'draft', prompt: 'Draft replies to my Google reviews that do not have a reply yet.' },
    { title: 'Improve titles of my top pages', text: 'Uses the queries people search for', tag: 'ok', prompt: 'Look at the queries my top pages get in Search Console and propose better meta titles for those pages.' },
  ] },
])

/**
 * Follow-up chips under an answer, on the chat's topic: after a Google Analytics question they are Google Analytics
 * follow-ups, after a Search Console one Search Console follow-ups, and so on. The topic is the newest message that
 * names one (a vague "and last month?" keeps the topic of the message before it). Typo-tolerant, like the backend.
 */
const FOLLOW_UP_TOPICS = Object.freeze([
  { key: 'analytics', rx: /\b(google )?an\w{0,2}l\w{0,3}t\w{0,3}cs\b|\bga ?4\b|\bbounce rate\b|\bpage ?views\b|\bsessions\b|\bconversions?\b/i, chips: [
    { label: 'Why did my traffic change?', text: 'In Google Analytics, when did my daily users drop or jump the most recently, and which channels, devices and pages explain it?' },
    { label: 'Which channels convert best?', text: 'In Google Analytics, which channels and sources bring the most engaged users and conversions over the last 30 days?' },
    { label: 'Compare with the month before', text: 'Compare my Google Analytics users, sessions and page views for the last 30 days with the 30 days before.' },
  ] },
  { key: 'search_console', rx: /\b(s\w{2,5}ch console|gsc|impressions?|click[- ]through|ctr|queries)\b/i, chips: [
    { label: 'Queries almost on page 1', text: 'Which Search Console queries have an average position between 8 and 20 and many impressions?' },
    { label: 'Pages that lost clicks', text: 'Which pages lost the most Search Console clicks in the last 28 days compared with the 28 days before?' },
    { label: 'Pages with a low CTR', text: 'Which pages have many impressions in Search Console but a low click-through rate?' },
  ] },
  { key: 'reviews', rx: /\breviews?\b|\bbusiness profile\b|\bgbp\b|\bratings?\b/i, chips: [
    { label: 'Reviews without a reply', text: 'Which of my Google reviews have no reply yet?' },
    { label: 'What do reviewers mention?', text: 'Summarise the common themes in my recent Google reviews, good and bad.' },
    { label: 'Draft replies', text: 'Draft replies to my Google reviews that do not have a reply yet.' },
  ] },
  { key: 'rankings', rx: /\b(rank(s|ing|ings|ed)?|positions?|keywords?|serp|domain rank)\b/i, chips: [
    { label: 'Keywords close to the top 10', text: 'Which of my keywords rank between 11 and 20, and which pages rank for them?' },
    { label: 'Biggest ranking changes', text: 'Which of my keywords moved up or down the most recently?' },
    { label: 'Compare with competitors', text: 'How do my rankings compare with my main competitors?' },
  ] },
  { key: 'backlinks', rx: /\b(backlinks?|referring domains?|links to my site)\b/i, chips: [
    { label: 'New and lost backlinks', text: 'Which backlinks and referring domains did I gain or lose recently?' },
    { label: 'My strongest backlinks', text: 'Which referring domains linking to my site are the strongest?' },
  ] },
])
const DEFAULT_FOLLOW_UPS = Object.freeze([
  { label: 'What should I fix first this week?', text: 'What should I fix first this week? Give me a short priority list based on my open issues and Search Console data.' },
  { label: 'Summarise my open SEO issues', text: 'Summarise my open SEO issues in plain language, grouped by how much they matter.' },
])
const FIX_FOLLOW_UPS = Object.freeze([
  DEFAULT_FOLLOW_UPS[0],
  { label: 'Write missing meta descriptions', text: 'Find pages with a missing or poor meta description and propose new descriptions.' },
])
export function chatTopic(runs = []) {
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    const text = runs[i]?.task?.kind === 'custom' ? String(runs[i].task.text || '') : ''
    const topic = FOLLOW_UP_TOPICS.find((t) => t.rx.test(text))
    if (topic) return topic.key
  }
  return null
}
/** The agent works step by step: when its answer ends by asking about the next item, the first chip says yes. */
export const NEXT_ONE = Object.freeze({ label: 'Yes, do the next one', text: 'Yes, do the next one.' })
export const MANUAL_STEPS = Object.freeze({ label: 'Show me how to do it manually', text: 'Show me how to fix this myself, step by step.' })
const SUMMARY_CHIP = Object.freeze({ label: 'Summarise my open SEO issues', text: 'Summarise my open SEO issues in plain language, grouped by how much they matter.' })
const BREADCRUMB_RECHECK = Object.freeze({ label: 'Check breadcrumb schema again', text: 'Check the BreadcrumbList schema fix again for every flagged page.' })
const ORGANIZATION_RECHECK = Object.freeze({ label: 'Check Organization schema again', text: 'Check the Organization schema fix again.' })
const ASKS_FOR_NEXT = /\b(next one|shall i|should i|do you want me|want me to|more (pages?|images?|items?|reviews?|issues?)|left)\b[^?]*\?\s*$/i
/** Whether a finished run actually made something the owner can act on (a proposal, a suggestion card, a draft, the fix cards). */
export function runMadeSomething(run) {
  return (run?.proposalIds?.length || 0) + (run?.draftIds?.length || 0) + (run?.counters?.suggestions || 0) > 0 || !!run?.authorFix
}
/**
 * Chips from the run's STATE, not from its wording:
 * - "Yes, do the next one" only after a step-by-step page fix that made something and asks about a next item
 * - a site-wide fix (breadcrumbs, Organization schema) never has a "next one": the manual steps, a re-check, the issue summary
 * - a run that asked about a next item but made nothing (it could not help): the manual steps instead of "next"
 */
export function followUpsFor(runs = []) {
  const last = runs[runs.length - 1]
  const chips = topicFollowUps(runs)
  if (last?.status !== 'completed') return chips
  const made = runMadeSomething(last)
  if (last.scope === 'site' || last.focus === 'breadcrumb' || last.focus === 'organization') {
    const recheck = last.focus === 'organization' ? ORGANIZATION_RECHECK : BREADCRUMB_RECHECK
    return made ? [MANUAL_STEPS, SUMMARY_CHIP] : [MANUAL_STEPS, recheck, SUMMARY_CHIP]
  }
  const asksNext = ASKS_FOR_NEXT.test(String(last.finalSummary || '').trim())
  if (asksNext && made) return [NEXT_ONE, ...chips.slice(0, 2)]
  if (asksNext && !made && last.focus !== 'chat') return [MANUAL_STEPS, ...chips.filter((c) => c.label !== MANUAL_STEPS.label).slice(0, 2)]
  return chips
}
function topicFollowUps(runs) {
  const topic = chatTopic(runs)
  if (topic) return FOLLOW_UP_TOPICS.find((t) => t.key === topic).chips
  return runs[runs.length - 1]?.task?.kind === 'fix_issues' ? FIX_FOLLOW_UPS : DEFAULT_FOLLOW_UPS
}

/** Change-log timeline from the stored history (design: Proposed -> Approved -> Published -> Verified / Undone). */
const HISTORY_LABELS = Object.freeze({
  proposed: ['Proposed', 'info'], approved: ['Approved', 'good'], rejected: ['Rejected', 'muted'], expired: ['Expired', 'muted'],
  executing: ['Publishing', 'info'], executed: ['Published', 'good'], verified: ['Verified', 'good'], failed: ['Failed', 'poor'],
  apply_uncertain: ['Outcome unknown', 'poor'], rolling_back: ['Undoing', 'info'], rolled_back: ['Undone', 'violet'], rollback_conflict: ['Undo stopped', 'poor'],
})
export function changeTimeline(change) {
  const hist = Array.isArray(change?.history) && change.history.length
    ? change.history
    : [{ status: 'proposed', at: change?.createdAt }, ...(change?.status && change.status !== 'proposed' ? [{ status: change.status, at: change.updatedAt }] : [])]
  return hist.map((h) => {
    const [label, tone] = h.status === 'executing' && h.code === 'REAPPLY' ? ['Reapplying', 'info'] : (HISTORY_LABELS[h.status] || [h.status, 'muted'])
    const detail = h.code === 'REAPPLIED' ? (h.status === 'verified' ? 'Reapplied: the live page shows the new value again' : 'Reapplied through the Odito plugin')
      : h.status === 'proposed' ? 'By the odito Agent'
      : h.status === 'executed' ? 'Through the Odito plugin'
        : h.status === 'verified' ? 'The live page shows the new value'
          : h.code ? codeMessage(h.code, '') : ''
    return { status: h.status, label, tone, at: h.at || null, detail }
  })
}

/** Change log status filters (design key-number boxes). */
export const LOG_FILTERS = Object.freeze([
  { key: 'all', label: 'All changes', sub: 'Every proposal and what happened to it', accent: 'var(--ink)' },
  { key: 'verified', label: 'Verified', sub: 'Live site matches the change', accent: 'var(--good)', valueClass: 'text-good-ink' },
  { key: 'rolled_back', label: 'Undone', sub: 'Restored to the old value', accent: 'var(--accent-violet)' },
  { key: 'failed', label: 'Failed', sub: 'Nothing was changed', accent: 'var(--poor)', valueClass: 'text-poor-ink' },
  { key: 'rejected', label: 'Rejected', sub: 'Never published', accent: 'var(--text-faint)' },
])

/** CSV of change rows (Change log "Export CSV"). Every cell is quoted; formula-like values are neutralised. */
export function changesCsv(changes = []) {
  const cell = (v) => {
    let s = v === null || v === undefined ? '' : String(v)
    if (/^[=+\-@]/.test(s)) s = `'${s}`
    return `"${s.replace(/"/g, '""')}"`
  }
  const head = ['Proposed', 'Change', 'Page', 'Before', 'After', 'Status', 'Approved at', 'Applied at']
  const rows = changes.map((c) => [c.createdAt, changeMeta(c).label, c.target?.url, changeValueText(c, c.before), changeValueText(c, c.after), changeStatusView(c.status).label, c.approval?.at, c.executedAt])
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

/** Host of the project's site ("https://www.a.com/" -> "www.a.com"). */
export function siteHost(url) {
  try { return new URL(url).host } catch { return url || '' }
}

/**
 * Whether the agent can write fixes to the site: WordPress with a working Bridge, or a connected Wix site. Unknown
 * (`tools` not loaded yet) counts as yes so nothing changes while the page loads. When it is no, a change request is
 * refused before any work ("connect WordPress first"); the Fix issues suggestions then ask for manual fixes instead.
 */
export function canChangeSite(tools) {
  if (!tools) return true
  const site = siteConnection(tools)
  if (site.isWix) return site.wixConnected
  return site.wordpressConnected && !!tools?.bridge?.ok
}

/** The words that tell the agent the owner makes the change (the server then never blocks the request on WordPress). */
export const MANUAL_CHANGE = 'I will make the change myself.'
/** "Fix my most important SEO issues" for a site the agent cannot change yet: the same issues, fixed by hand. */
export const MANUAL_FIX_TEXT = `Find my most important open SEO issues and tell me exactly how to fix each one. ${MANUAL_CHANGE} Start with the most important one, then tell me how many are left.`

/** A Fix issues suggestion's message: as written when the agent can change the site, else the manual version. */
export function fixSuggestionText(s, canChange) {
  if (s.kind === 'fix_issues') return canChange ? null : MANUAL_FIX_TEXT
  if (canChange || !s.prompt || (s.tag !== 'ok' && s.tag !== 'review')) return s.prompt
  return `${s.prompt.replace(/\bpropose\b/gi, 'suggest')} ${MANUAL_CHANGE} Start with the first one, then tell me how many are left.`
}

const clip = (v, n) => {
  const t = String(v ?? '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

/**
 * The message a "How to fix" button sends to the agent about ONE issue: what it is, where it was found and what the
 * audit says, then the ask (explain it, and give the fix step by step, starting with the first page). Kept well under
 * the composer's limit. `source` names the page the issue came from (AEO, GEO, On-Page…).
 * With `page` (one URL) the message is about that page only: the agent looks at it alone and gives its fix.
 * @param {{ source?: string, title: string, id?: string, severity?: string, area?: string, pages?: string[], pageCount?: number, description?: string, recommendation?: string, page?: string }} issue
 */
export function issueAskText({ source, title, id, severity, area, pages = [], pageCount, description, recommendation, page }) {
  const lines = [`Help me fix this ${source ? `${source} ` : ''}issue${page ? ' on one page' : ''}: "${clip(title, 160)}"${id ? ` (${clip(id, 60)})` : ''}.`]
  const facts = [severity && `Priority: ${severity}`, area && `Area: ${clip(area, 60)}`, !page && Number.isFinite(pageCount) && `${pageCount} page${pageCount === 1 ? '' : 's'} affected`].filter(Boolean)
  if (facts.length) lines.push(facts.join(' · '))
  const list = (pages || []).filter(Boolean).slice(0, 3)
  if (page) lines.push(`Page: ${clip(page, 200)}`)
  else if (list.length) lines.push(`Pages:\n${list.map((p) => `• ${clip(p, 100)}`).join('\n')}${(pageCount || 0) > list.length ? `\n• and ${pageCount - list.length} more` : ''}`)
  if (description) lines.push(`What the audit says: ${clip(description, 220)}`)
  if (recommendation) lines.push(`Recommended fix: ${clip(recommendation, 220)}`)
  const ask = page
    ? `Look at this page only. Explain why it matters in plain words, then tell me exactly how to fix it on this page, step by step. ${MANUAL_CHANGE}`
    : `Explain why it matters in plain words, then tell me exactly how to fix it, step by step, starting with the first page. ${MANUAL_CHANGE}`
  // The ask always survives: the facts above it are trimmed if the whole message would be too long.
  const body = lines.join('\n')
  const room = ASK_MAX - ask.length - 1
  return `${body.length > room ? `${body.slice(0, room - 1)}…` : body}\n${ask}`
}

/** The agent's message box takes at most this many characters (ChatComposer's CUSTOM_MAX). */
export const ASK_MAX = 1000

/** /app/agent link that opens a new chat and sends `text` at once (the chat page reads `?ask=`). */
export const agentAskHref = (text) => `/app/agent?ask=${encodeURIComponent(String(text || '').slice(0, ASK_MAX))}`

/**
 * Which website connection the agent screens offer, from GET /agent/tools: the site's platform (server-detected from
 * the connections, the site address and the crawl's generator meta) decides between "Connect Wix" and "Connect
 * WordPress". On Wix Odito applies the SEO title and meta description of the pages Wix knows (pages, blog posts, products).
 */
export function siteConnection(tools) {
  const platform = tools?.site?.platform || 'unknown'
  const wp = !!tools?.connections?.wordpress?.connected
  const wix = tools?.connections?.wix || {}
  const isWix = !wp && (platform === 'wix' || !!wix.connected)
  return {
    platform,
    isWix,
    wixConnected: !!wix.connected,
    wixHomepageUrl: wix.homepageUrl || null,
    wordpressConnected: wp,
    connectLabel: isWix ? 'Connect Wix' : 'Connect WordPress',
  }
}
