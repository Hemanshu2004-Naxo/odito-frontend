/**
 * Weekly Tasks API (backend: odito_backend/src/modules/weekly_tasks). Every route is project-scoped and owner-checked
 * on the server (req.projectId only). The client sends only: edited values for a preview, the {changeId, fingerprint}
 * pairs it showed for an approval, a skip reason, snooze weeks and settings — never a status, a project id or a target.
 */
import apiService from '@/lib/apiService'

const p = (projectId) => `/projects/${encodeURIComponent(projectId)}`
const t = (projectId, taskId) => `${p(projectId)}/weekly-tasks/${encodeURIComponent(taskId)}`

export const weeklyTasksService = {
  getCurrent: (projectId) => apiService.get(`${p(projectId)}/weekly-plans/current`),
  listPlans: (projectId, limit = 8) => apiService.get(`${p(projectId)}/weekly-plans?limit=${encodeURIComponent(limit)}`),
  generate: (projectId) => apiService.post(`${p(projectId)}/weekly-plans/generate`, {}),
  /** One week (read-only history view): { plan, tasks }. */
  getPlan: (projectId, planId) => apiService.get(`${p(projectId)}/weekly-plans/${encodeURIComponent(planId)}`),
  /** This week's narrated video of every task on the board: { video: { status, progress, step, videoUrl, shareUrl, stale, error, … } }. */
  getVideo: (projectId) => apiService.get(`${p(projectId)}/weekly-plans/current/video`),
  /** Make the video (returns the existing one when the tasks have not changed, unless regenerate). */
  createVideo: (projectId, regenerate = false) => apiService.post(`${p(projectId)}/weekly-plans/current/video`, regenerate ? { regenerate: true } : {}),
  /** Public one-click unsubscribe from the weekly email (signed token from the email link; no sign-in needed). */
  unsubscribe: (token) => apiService.post('/weekly-email/unsubscribe', { token }),
  getTask: (projectId, taskId) => apiService.get(t(projectId, taskId)),
  /** values: { [valueKey]: text } — only the values the owner edited. */
  preview: (projectId, taskId, values = {}) => apiService.post(`${t(projectId, taskId)}/preview`, { values }),
  approve: (projectId, taskId, changes) => apiService.post(`${t(projectId, taskId)}/approve`, {
    changes: changes.map((c) => ({ changeId: c.changeId, fingerprint: c.fingerprint })),
  }),
  apply: (projectId, taskId) => apiService.post(`${t(projectId, taskId)}/apply`, {}),
  undo: (projectId, taskId, changeIds) => apiService.post(`${t(projectId, taskId)}/undo`, changeIds?.length ? { changeIds } : {}),
  markDone: (projectId, taskId) => apiService.post(`${t(projectId, taskId)}/mark-done`, {}),
  unmark: (projectId, taskId) => apiService.post(`${t(projectId, taskId)}/unmark`, {}),
  skip: (projectId, taskId, reason, note) => apiService.post(`${t(projectId, taskId)}/skip`, note ? { reason, note } : { reason }),
  snooze: (projectId, taskId, weeks) => apiService.post(`${t(projectId, taskId)}/snooze`, { weeks }),
  /** Opens (or reuses) the AI Agent conversation for the task; returns { runId, conversationId }. */
  agent: (projectId, taskId) => apiService.post(`${t(projectId, taskId)}/agent`, {}),
  getSettings: (projectId) => apiService.get(`${p(projectId)}/weekly-settings`),
  // apiService has no put(); request() is its generic call (lib/apiService.js is not edited).
  putSettings: (projectId, settings) => apiService.request(`${p(projectId)}/weekly-settings`, { method: 'PUT', body: JSON.stringify(settings) }),
}

export default weeklyTasksService
