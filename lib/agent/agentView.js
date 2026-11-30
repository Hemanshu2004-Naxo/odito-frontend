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
})
export const changeToolMeta = (tool) => CHANGE_TOOLS[tool] || { label: tool || 'Change', short: tool || 'Change', risk: 'medium', source: 'WordPress' }

/** Agent tool names as people read them (the work log). */
export const AGENT_TOOL_LABELS = Object.freeze({
  read_issues: { label: 'Read SEO issues', source: 'Odito audit' },
  read_page_seo: { label: 'Read page SEO', source: 'WordPress' },
  read_search_console: { label: 'Read Search Console', source: 'Search Console' },
  read_index_status: { label: 'Check Google indexing', source: 'Search Console' },
  read_reviews: { label: 'Read reviews', source: 'Business Profile' },
  propose_meta_title: { label: 'Propose a meta title', source: 'WordPress' },
  propose_meta_description: { label: 'Propose a meta description', source: 'WordPress' },
  propose_canonical: { label: 'Propose a canonical URL', source: 'WordPress' },
  propose_faq_schema: { label: 'Propose FAQ schema', source: 'WordPress' },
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
export function changeOutcome(change) {
  if (!change) return null
  const code = change.error?.code
  switch (change.status) {
    case 'verified': return { tone: 'good', text: 'Applied and verified: the live page now shows the new value.' }
    case 'executed': return { tone: 'fair', text: 'Applied, but the live page could not be confirmed yet. Check the page; it will be re-checked.' }
    case 'failed': return { tone: 'poor', text: codeMessage(code, change.error?.message || 'The change could not be applied. Nothing was changed.') }
    case 'apply_uncertain': return { tone: 'poor', text: 'The site did not confirm whether the change was saved. Odito will check the live page; do not approve it again until it shows Applied or Failed.' }
    case 'rolled_back': return { tone: 'good', text: 'Undone: the original value is back on the page.' }
    case 'rollback_conflict': return { tone: 'poor', text: codeMessage('ROLLBACK_CONFLICT') }
    case 'rejected': return { tone: 'muted', text: 'Rejected. Nothing was changed.' }
    case 'expired': return { tone: 'muted', text: 'This proposal expired. Nothing was changed.' }
    default: return null
  }
}

export const UNDOABLE = Object.freeze(['verified', 'executed'])
export const canUndo = (change) => UNDOABLE.includes(change?.status)
export const isOpenProposal = (change) => change?.status === 'proposed'

/** A stored before/after value as display text. FAQ pairs become "Q: … / A: …" lines. */
export function valueText(value) {
  if (value === null || value === undefined || value === '') return null
  if (Array.isArray(value)) return value.map((p) => `Q: ${p?.question ?? ''}\nA: ${p?.answer ?? ''}`).join('\n\n')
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
    case 'limit_reached': return { label: 'Stopped at a limit', tone: 'fair', message: `The run stopped at ${LIMIT_LABELS[reason] || 'a limit'}. Its proposals so far are kept.` }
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
    const [label, tone] = HISTORY_LABELS[h.status] || [h.status, 'muted']
    const detail = h.status === 'proposed' ? 'By the odito Agent'
      : h.status === 'executed' ? 'Through the Odito SEO Bridge'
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
  const rows = changes.map((c) => [c.createdAt, changeToolMeta(c.tool).label, c.target?.url, valueText(c.before), valueText(c.after), changeStatusView(c.status).label, c.approval?.at, c.executedAt])
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

/** Host of the project's site ("https://www.a.com/" -> "www.a.com"). */
export function siteHost(url) {
  try { return new URL(url).host } catch { return url || '' }
}
