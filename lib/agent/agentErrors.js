/**
 * Readable messages for every backend code the agent UI can meet (runs, changes, tools, policies, drafts, replies).
 * Never shows a stack trace, a raw server message with internals, or an id. Unknown codes fall back to a generic
 * sentence; HTTP status gives a hint when there is no code.
 */
export const AGENT_ERROR_MESSAGES = Object.freeze({
  // runs
  AGENT_RUNS_DISABLED: 'The AI agent is turned off right now.',
  LLM_NOT_CONFIGURED: 'The AI agent is not set up on this server yet.',
  // The AI provider account behind this server has no credit left (Anthropic billing). Not fixed by retrying.
  LLM_NO_CREDIT: 'The AI account behind Odito is out of credit, so the agent cannot run. Nothing was changed on your site. Add credit to the AI provider account (Anthropic → Plans & Billing), then try again.',
  LLM_AUTH_ERROR: 'The AI provider did not accept this server\'s API key, so the agent cannot run. Nothing was changed on your site.',
  INVALID_TASK: 'Check the request: describe the task in 5 to 1,000 characters, or choose how many fixes to propose.',
  PLAN_NOT_ALLOWED: 'Your plan does not include the AI agent.',
  PLAN_LIMIT_REACHED: 'Your plan\'s agent usage for this month is used up.',
  DAILY_TOKEN_CAP_REACHED: 'Today\'s agent usage limit is reached. Try again tomorrow.',
  DAILY_BUDGET_REACHED: 'The AI agent has reached today\'s usage limit. It will be available again tomorrow.',
  SITE_DAILY_BUDGET_REACHED: 'The AI agent has reached today\'s usage limit for this website. It will be available again tomorrow.',
  RUN_RATE_LIMITED: 'You started a lot of agent runs in the last hour. Try again a little later.',
  RATE_LIMITED: 'Too many requests in a short time. Wait a moment and try again.',
  TOO_MANY_ACTIVE_RUNS: 'This project already has two agent runs in progress. Wait for one to finish or cancel it.',
  AGENT_BUSY: 'The AI agent is busy. Try again in a few minutes.',
  RUN_NOT_FOUND: 'That run no longer exists.',
  // changes (Phase 2)
  APPROVAL_REQUIRED: 'This change has to be approved before it can be applied.',
  APPROVAL_EXPIRED: 'The approval expired before the change was applied. Approve it again.',
  APPROVAL_USED: 'This approval was already used.',
  APPROVAL_NOT_USABLE: 'This approval can no longer be used.',
  NOT_APPROVABLE: 'This change can no longer be approved: it was already approved, rejected or it expired.',
  NOT_REJECTABLE: 'This change can no longer be rejected.',
  NOT_EXECUTABLE: 'This change cannot be applied in its current state.',
  NOT_UNDOABLE: 'This change cannot be undone in its current state.',
  PROPOSAL_EXPIRED: 'This proposal expired. Ask the agent to propose it again.',
  PROPOSAL_CHANGED: 'This proposal no longer matches what was reviewed, so nothing was applied.',
  LIVE_VALUE_CHANGED: 'The page was edited since this was proposed, so nothing was changed. Run the agent again to get a fresh proposal.',
  AUTO_ROLLBACK: 'A page did not show exactly one correct breadcrumb trail after the change, so Odito turned it back off. Open the change to see which page and why.',
  ROLLBACK_CONFLICT: 'The page was edited after the change was applied, so the undo was stopped and nothing was changed. Fix it on the site, or edit it by hand.',
  RESTORE_NOT_APPLIED: 'The previous value could not be restored. Nothing else was changed.',
  UNDO_INTERRUPTED: 'The undo was interrupted. Check the page; the change log shows what happened.',
  // Wix (SEO title + description of a page)
  WIX_PERMISSION_DENIED: 'The Wix API key does not have permission to change SEO settings. In the Wix API Keys Manager, give the key the "Manage SEO Settings" permission for this site.',
  WIX_UNAUTHORIZED: 'Wix rejected the API key. Check that it is correct and has not been deleted, then connect Wix again.',
  WIX_NOT_TESTED: 'Run Test Connection for Wix first, so Odito knows which pages are on your Wix site.',
  DRAFT_SAVED_NOT_PUBLISHED: 'Wix saved the change as a draft but did not publish it, so the live page is unchanged. Publish the site in Wix, then check again.',
  DRAFT_LIVE_CONFLICT: 'The Wix draft and the live page have different SEO tags, so Odito stopped before changing anything.',
  RECONCILE_INCOMPLETE: 'Odito could not compare the Wix draft with the live page, so it changed nothing.',
  PUBLIC_PAGE_UNREADABLE: 'Odito could not read the public page, so it cannot check what is live. Nothing was changed.',
  WIX_PAGE_NOT_MATCHED: 'Odito could not find this page in your Wix site\'s SEO settings, so paste the value in the Wix editor instead.',
  VALUE_OUT_OF_BOUNDS: 'Check the length: the SEO title can be up to 120 characters and the meta description up to 320.',
  VALUE_NOT_STORABLE_AS_IS: 'Use one line of plain text, without line breaks, double spaces or spaces at the start or end.',
  NOT_RECHECKABLE: 'There is nothing to re-check for this change.',
  NOT_OPEN: 'This suggestion was already chosen.',
  ALREADY_CHOSEN: 'This suggestion was already added.',
  INVALID_CHOICE: 'Choose one of the suggestions shown.',
  BUSY: 'That is already in progress. Wait a moment.',
  REGENERATE_FAILED: 'A new suggestion could not be written just now. Nothing was saved; try again.',
  PROPOSE_FAILED: 'It could not be added to the change log. Nothing was changed.',
  NOT_REAPPLIABLE: 'Only an undone change can be reapplied.',
  REAPPLY: 'Started again by you after the undo',
  REAPPLY_CONFLICT: 'The page was edited after the undo, so the reapply was stopped and nothing was changed. Their edit is still on the page.',
  REAPPLY_INTERRUPTED: 'The reapply was interrupted before anything was written. The original value is still on the page.',
  WRITE_REFUSED: 'The site refused the change, so nothing was written.',
  SITE_UNAVAILABLE: 'The site could not be reached, so nothing was written. Check the WordPress connection and try again.',
  INTERRUPTED_NOT_WRITTEN: 'The change was interrupted before anything was written.',
  READ_FAILED: 'The page\'s current value could not be read from the site. Check the WordPress connection and try again.',
  NO_CHANGE: 'The site already has this value.',
  BRIDGE_REQUIRED: 'Changes need the current Odito plugin on your WordPress site. Install or update it from Settings → Connected accounts, then try again.',
  // The site refused Odito before anything was written; Settings → Connected accounts shows the steps for each.
  SITE_BLOCKING_ODITO: 'Your site is blocking Odito, so nothing was changed. Open Settings → Connected accounts for the steps to allow it.',
  SITE_CLOCK_WRONG: 'Your site\'s clock is wrong, so it refused Odito\'s request and nothing was changed. Ask your hosting provider to correct the server\'s time.',
  RECONNECT_REQUIRED: 'WordPress needs to allow Odito again. An administrator can do that in WordPress under Settings → Odito. Nothing was changed.',
  PLUGIN_NOT_ACTIVE: 'The Odito plugin is not active on your site, so nothing was changed. Activate it in WordPress under Plugins, then try again.',
  PLUGIN_REFUSED: 'The Odito plugin refused this request, so nothing was changed.',
  VALUE_OUT_OF_BOUNDS: 'The proposed value is outside the allowed length.',
  VALUE_NOT_STORABLE_AS_IS: 'WordPress would change this value when saving it, so it was not applied.',
  NOT_FOUND: 'That change no longer exists.',
  // tools (Phase 3)
  LIMIT_REACHED: 'A usage limit for the agent was reached.',
  TARGET_NOT_ON_SITE: 'That page is not on this project\'s website.',
  TARGET_NOT_FOUND: 'That page could not be found on the connected WordPress site.',
  IMAGE_NOT_ON_SITE: 'That image is served from another domain (for example a CDN), so its alt text has to be changed in WordPress by hand.',
  TOOL_DISABLED: 'This action is turned off in the agent settings.',
  NOT_AVAILABLE: 'This action is not available for this project yet.',
  FORBIDDEN_FIELD: 'The request tried to set a protected field and was refused.',
  CANONICAL_OFF_SITE: 'A canonical must point to a page on this project\'s own site.',
  FAQ_NOT_ON_PAGE: 'FAQ schema can only describe questions and answers the page shows.',
  // policies / drafts / replies
  INVALID_POLICY: 'That setting is not available. Every change needs your approval.',
  UNKNOWN_TOOL: 'That agent action does not exist.',
  DRAFT_NOT_FOUND: 'That draft no longer exists.',
  DRAFT_NOT_OPEN: 'This draft was already posted or discarded.',
  INVALID_DRAFT: 'This draft is not valid any more.',
  ALREADY_REPLIED: 'This review already has a reply, so the draft was not posted.',
  REPLY_REJECTED: 'Google did not accept this reply because it may break their content rules.',
  PROJECT_ID_CONFLICT: 'This request was refused because it mixed two projects.',
  INTERNAL_ERROR: 'Something went wrong on our side. Try again in a moment.',
})

/** Names of the run limits, for "stopped at a limit" messages. */
export const LIMIT_LABELS = Object.freeze({
  max_steps: 'the maximum number of steps',
  max_tool_calls: 'the maximum number of actions',
  token_budget: 'the usage budget for one run',
  daily_token_cap: 'today\'s usage limit',
  wall_clock: 'the time limit',
  max_tokens: 'the answer length limit',
  calls_per_run: 'the maximum number of actions in one run',
  proposals_per_15_minutes: 'the number of proposals allowed per 15 minutes',
  plan: 'your plan',
  plan_monthly_tool_calls: 'your plan\'s monthly actions',
  index_inspections_per_day: 'today\'s Google URL Inspection limit',
})

/** A message for an error thrown by apiService (it carries .code and .status). */
export function agentErrorMessage(error, fallback = 'Something went wrong. Try again.') {
  if (!error) return fallback
  const code = error.code || error?.error?.code
  if (code && AGENT_ERROR_MESSAGES[code]) {
    const limit = error.details?.limit
    return limit && LIMIT_LABELS[limit] ? `${AGENT_ERROR_MESSAGES[code]} (${LIMIT_LABELS[limit]})` : AGENT_ERROR_MESSAGES[code]
  }
  if (error.status === 401) return 'Your session ended. Sign in again.'
  if (error.status === 403) return 'You do not have access to this project.'
  if (error.status === 404) return 'That item no longer exists.'
  if (error.status === 429) return AGENT_ERROR_MESSAGES.RATE_LIMITED
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You are offline. Check your connection and try again.'
  return fallback
}

/** A message for a code stored on a change (change.error.code) or a tool result. */
export const codeMessage = (code, fallback = null) => (code && AGENT_ERROR_MESSAGES[code]) || fallback
