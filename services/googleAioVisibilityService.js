/**
 * Google AI Overview Visibility API (Google SERP AI Overviews collected through DataForSEO Google Organic SERP).
 * Backend: /api/ai-visibility/google-aio/projects/:id/....
 */
import apiService from '@/lib/apiService'

const base = (projectId) => `/ai-visibility/google-aio/projects/${projectId}`

export const googleAioVisibilityService = {
  getSummary: (projectId) => apiService.get(`${base(projectId)}/summary`),
  /** What the next run would ask (exactly five questions) and where; makes no paid request. */
  getQuestionSelection: (projectId, { device = 'desktop' } = {}) => apiService.get(`${base(projectId)}/question-selection?device=${encodeURIComponent(device)}`),
  listRuns: (projectId, { page = 1, limit = 10 } = {}) => apiService.get(`${base(projectId)}/runs?page=${page}&limit=${limit}`),
  getRun: (projectId, runId) => apiService.get(`${base(projectId)}/runs/${runId}`),
  /**
   * Only the device (and optionally exactly five question ids) are sent; location, language and limits are the server's.
   * includeClaude (boolean) also asks the same five questions to Claude: five more paid requests. Left out when not given.
   */
  startRun: (projectId, { device = 'desktop', questionIds, includeClaude } = {}) => apiService.post(`${base(projectId)}/runs`, {
    device,
    ...(questionIds ? { questionIds } : {}),
    ...(typeof includeClaude === 'boolean' ? { includeClaude } : {}),
  }),
  cancelRun: (projectId, runId) => apiService.post(`${base(projectId)}/runs/${runId}/cancel`, {}),
  /** Re-sends ONLY the failed questions of a finished run (same run); answered questions are not searched again. */
  retryFailed: (projectId, runId) => apiService.post(`${base(projectId)}/runs/${runId}/retry-failed`, {}),
  listEvidence: (projectId, runId) => apiService.get(`${base(projectId)}/runs/${runId}/evidence`),
  getEvidence: (projectId, runId, questionId) => apiService.get(`${base(projectId)}/runs/${runId}/evidence/${encodeURIComponent(questionId)}`),
  getQuestionHistory: (projectId, questionId, { limit = 20 } = {}) => apiService.get(`${base(projectId)}/questions/${encodeURIComponent(questionId)}/history?limit=${limit}`),
  getTrend: (projectId, range = '90d') => apiService.get(`${base(projectId)}/trend?range=${encodeURIComponent(range)}`),
}

export default googleAioVisibilityService
