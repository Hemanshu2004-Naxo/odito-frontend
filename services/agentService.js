/**
 * AI SEO agent API (backend: odito_backend/src/modules/agent). Every route is project-scoped and owner-checked on the
 * server (req.projectId only); the client never sends a project id, user id, model, limits or status in a body.
 *
 *   runs      POST/GET /projects/:id/agent/runs, GET .../runs/:runId, POST .../runs/:runId/cancel
 *   chats     GET /projects/:id/agent/conversations, GET .../conversations/:id (runs of one chat)
 *   changes   GET /projects/:id/agent/changes, GET .../:changeId, POST .../:changeId/approve|reject|undo|reapply
 *   settings  GET /projects/:id/agent/tools, GET/PUT .../agent/policies
 *   drafts    GET /projects/:id/agent/review-drafts, POST .../:draftId/discard
 */
import apiService from '@/lib/apiService'

const base = (projectId) => `/projects/${encodeURIComponent(projectId)}/agent`
const qs = (params = {}) => {
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') s.set(k, String(v))
  const str = s.toString()
  return str ? `?${str}` : ''
}

export const agentService = {
  /** kind "fix_issues" (maxProposals 1-10) or "custom" (text, at most 1000 characters). */
  startRun: (projectId, { kind, text, maxProposals, conversationId }) => apiService.post(`${base(projectId)}/runs`, {
    kind,
    ...(kind === 'custom' ? { text } : {}),
    ...(Number.isInteger(maxProposals) ? { maxProposals } : {}),
    // A follow-up message in an open chat (the server checks it is a chat of this project and not busy).
    ...(conversationId ? { conversationId } : {}),
  }),
  /**
   * "Fix with AI" on an author & schema issue: the server checks which pages Odito can fix, creates their fix tasks and
   * opens a chat about them -> { runId, pages, totalPages }.
   */
  startAuthorFix: (projectId, { issueCode, pageUrls }) => apiService.post(`${base(projectId)}/author-fix`, {
    issueCode,
    ...(Array.isArray(pageUrls) && pageUrls.length ? { pageUrls } : {}),
  }),
  /** Schema type check of all affected pages (author-fix chat, issue invalid_schema_type). refresh: read the plugin state again. */
  getSchemaTypeCheck: (projectId, checkId, { refresh = false } = {}) => apiService.get(`${base(projectId)}/schema-type-checks/${encodeURIComponent(checkId)}${refresh ? '?refresh=1' : ''}`),
  /** "Try again": reads the pages that could not be checked once more. */
  retrySchemaTypeCheck: (projectId, checkId) => apiService.post(`${base(projectId)}/schema-type-checks/${encodeURIComponent(checkId)}/restart`, {}),
  /** Before/after for these pages (all fixable ones without urls); types: { [url]: page type }, services, edits: { [url]: service fields | null }, existing: { [url]: 'complete' | 'keep' } = the owner's choices. */
  previewSchemaTypes: (projectId, checkId, { urls, types, services, edits, existing } = {}) => apiService.post(`${base(projectId)}/schema-type-checks/${encodeURIComponent(checkId)}/preview`, { ...(urls ? { urls } : {}), ...(types ? { types } : {}), ...(services ? { services } : {}), ...(edits ? { edits } : {}), ...(existing ? { existing } : {}) }),
  /** pages: [{ url, planId, fingerprint }] = the exact versions the owner approved. */
  applySchemaTypes: (projectId, checkId, pages) => apiService.post(`${base(projectId)}/schema-type-checks/${encodeURIComponent(checkId)}/apply`, { pages }),
  /** Chats: one item per conversation (title = first request, latestRun = status). */
  listConversations: (projectId, { page = 1, limit = 30 } = {}) => apiService.get(`${base(projectId)}/conversations${qs({ page, limit })}`),
  /** One chat's runs, oldest first. Accepts the id of any run in the chat. */
  getConversation: (projectId, id) => apiService.get(`${base(projectId)}/conversations/${encodeURIComponent(id)}`),
  listRuns: (projectId, { page = 1, limit = 10 } = {}) => apiService.get(`${base(projectId)}/runs${qs({ page, limit })}`),
  getRun: (projectId, runId) => apiService.get(`${base(projectId)}/runs/${encodeURIComponent(runId)}`),
  cancelRun: (projectId, runId) => apiService.post(`${base(projectId)}/runs/${encodeURIComponent(runId)}/cancel`, {}),

  listChanges: (projectId, { status, page = 1, limit = 20 } = {}) => apiService.get(`${base(projectId)}/changes${qs({ status, page, limit })}`),
  /** { total, byStatus: { [status]: n } } in one request (one server-side $group). */
  countChanges: (projectId) => apiService.get(`${base(projectId)}/changes/counts`),
  getChange: (projectId, changeId) => apiService.get(`${base(projectId)}/changes/${encodeURIComponent(changeId)}`),
  approveChange: (projectId, changeId) => apiService.post(`${base(projectId)}/changes/${encodeURIComponent(changeId)}/approve`, {}),
  rejectChange: (projectId, changeId) => apiService.post(`${base(projectId)}/changes/${encodeURIComponent(changeId)}/reject`, {}),
  undoChange: (projectId, changeId) => apiService.post(`${base(projectId)}/changes/${encodeURIComponent(changeId)}/undo`, {}),
  /** Puts an undone change back. 200 with status rolled_back + reapply.error when nothing was written (e.g. REAPPLY_CONFLICT). */
  /** Suggestions the owner reviews in the chat before they reach the change log (like / another one / pick one). */
  listRunSuggestions: (projectId, runId) => apiService.get(`${base(projectId)}/runs/${encodeURIComponent(runId)}/suggestions`),
  dislikeSuggestion: (projectId, suggestionId) => apiService.post(`${base(projectId)}/suggestions/${encodeURIComponent(suggestionId)}/dislike`, {}),
  /** index: which shown candidate (omit for "Like it" on the one shown). The value itself always comes from the server. */
  chooseSuggestion: (projectId, suggestionId, index) => apiService.post(`${base(projectId)}/suggestions/${encodeURIComponent(suggestionId)}/choose`, index === undefined ? {} : { index }),
  reapplyChange: (projectId, changeId) => apiService.post(`${base(projectId)}/changes/${encodeURIComponent(changeId)}/reapply`, {}),

  getTools: (projectId) => apiService.get(`${base(projectId)}/tools`),
  /** What the agent can fix (the server's capability registry): issue codes, page or site scope, manual steps. */
  getCapabilities: (projectId) => apiService.get(`${base(projectId)}/capabilities`),
  getPolicies: (projectId) => apiService.get(`${base(projectId)}/policies`),
  /** mode is "ask" or "never" only; the server refuses anything else ("auto" included). */
  setPolicy: (projectId, tool, mode) => apiService.request(`${base(projectId)}/policies`, { method: 'PUT', body: JSON.stringify({ tool, mode }) }),

  listReviewDrafts: (projectId, { status = 'draft' } = {}) => apiService.get(`${base(projectId)}/review-drafts${qs({ status })}`),
  discardReviewDraft: (projectId, draftId) => apiService.post(`${base(projectId)}/review-drafts/${encodeURIComponent(draftId)}/discard`, {}),
}

export default agentService
