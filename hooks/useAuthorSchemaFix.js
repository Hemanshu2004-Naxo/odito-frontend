"use client"

import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import apiService from "@/lib/apiService"
import { queryKeys } from "@/lib/query/keys"

/**
 * Author & Schema Auto-Fix: the task's newest plan + the actions. Preview and reverify run in the background on the
 * server (a fresh crawl, up to ~4 minutes): while a job runs the plan is polled every 3 seconds; while an automatic
 * re-check is scheduled it is polled every 30 seconds. No action retries on its own.
 */
export function useAuthorSchemaFixPlan(projectId, taskId, { enabled = true } = {}) {
  return useQuery(planQueryOptions(projectId, taskId, { enabled }))
}

/** The newest plan of several tasks (the agent's fix-cards heading): the same queries, so the same cache as each card. */
export function useAuthorSchemaFixPlans(projectId, taskIds = []) {
  return useQueries({ queries: taskIds.map((taskId) => planQueryOptions(projectId, taskId)) })
}

const LOAD_FAILED = "The fix could not be loaded"
const MAX_BATCH = 50 // the server's limit per call

async function fetchOnePlan(taskId) {
  const response = await apiService.getAuthorSchemaFix(taskId)
  if (!response?.success) throw new Error(response?.message || LOAD_FAILED)
  return response.data?.plan || null
}

// DataLoader-style batching: plan reads asked for in the same tick (the fix cards ask for every page at once, and
// polls that line up) go out as ONE request instead of one per task. Each task keeps its own query, cache entry,
// polling interval and error; a lone read still uses the single-task endpoint.
let pendingPlans = new Map() // taskId -> [{ resolve, reject }]
let flushScheduled = false

function loadPlan(taskId) {
  return new Promise((resolve, reject) => {
    if (!pendingPlans.has(taskId)) pendingPlans.set(taskId, [])
    pendingPlans.get(taskId).push({ resolve, reject })
    if (!flushScheduled) { flushScheduled = true; setTimeout(flushPlans, 0) }
  })
}

async function flushPlans() {
  const batch = pendingPlans
  pendingPlans = new Map()
  flushScheduled = false
  const settle = (id, ok, value) => batch.get(id).forEach((w) => (ok ? w.resolve(value) : w.reject(value)))
  const ids = [...batch.keys()]
  if (ids.length === 1) {
    try { settle(ids[0], true, await fetchOnePlan(ids[0])) } catch (error) { settle(ids[0], false, error) }
    return
  }
  for (let i = 0; i < ids.length; i += MAX_BATCH) {
    const chunk = ids.slice(i, i + MAX_BATCH)
    try {
      const response = await apiService.getAuthorSchemaFixes(chunk)
      if (!response?.success) throw new Error(response?.message || LOAD_FAILED)
      for (const id of chunk) {
        const r = response.data?.results?.[id]
        if (!r || r.error) settle(id, false, new Error(r?.error?.message || LOAD_FAILED))
        else settle(id, true, r.plan || null)
      }
    } catch (error) {
      chunk.forEach((id) => settle(id, false, error))
    }
  }
}

function planQueryOptions(projectId, taskId, { enabled = true } = {}) {
  return {
    queryKey: queryKeys.wordpress.authorSchemaFix(projectId, taskId),
    queryFn: () => loadPlan(String(taskId)),
    enabled: !!projectId && !!taskId && enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
    refetchInterval: (query) => {
      const plan = query.state.data
      if (plan?.job?.state === "running") return 3000
      if (plan?.verification?.nextRetryAt) return 30000
      return false
    },
  }
}

function useAction(projectId, taskId, fn, { profile = false } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    retry: false,
    onSettled: () => {
      if (!projectId) return
      queryClient.invalidateQueries({ queryKey: queryKeys.wordpress.authorSchemaFix(projectId, taskId) })
      if (profile) queryClient.invalidateQueries({ queryKey: queryKeys.wordpress.authorProfile(projectId, taskId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all(projectId) })
    },
  })
}

const unwrap = (fallback) => (response) => {
  if (!response?.success) throw new Error(response?.message || fallback)
  return response.data
}

export const usePreviewAuthorFix = (projectId, taskId) =>
  useAction(projectId, taskId, () => apiService.previewAuthorSchemaFix(taskId).then(unwrap("The preview could not be started")))

/** Approve (bound to the fingerprint on screen) when the plan needs it, then apply. */
export const useApplyAuthorFix = (projectId, taskId) =>
  useAction(projectId, taskId, async ({ planId, fingerprint, needsApproval }) => {
    if (needsApproval) await apiService.approveAuthorSchemaFix(taskId, { planId, fingerprint }).then(unwrap("The approval could not be saved"))
    return apiService.applyAuthorSchemaFix(taskId, { planId }).then(unwrap("The fixes could not be applied"))
  })

export const useReverifyAuthorFix = (projectId, taskId) =>
  useAction(projectId, taskId, ({ planId }) => apiService.reverifyAuthorSchemaFix(taskId, { planId }).then(unwrap("The check could not be started")))

export const useRollbackAuthorFix = (projectId, taskId) =>
  useAction(projectId, taskId, ({ issueKeys, all }) => apiService.rollbackAuthorSchemaFix(taskId, { issueKeys, all }).then(unwrap("The rollback could not be done")))

export function useAuthorProfile(projectId, taskId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.wordpress.authorProfile(projectId, taskId),
    queryFn: () => apiService.getAuthorProfile(taskId).then(unwrap("The author profile could not be loaded")),
    enabled: !!projectId && !!taskId && enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })
}

export const useSaveAuthorProfile = (projectId, taskId) =>
  useAction(projectId, taskId, (body) => apiService.saveAuthorProfile(taskId, body).then(unwrap("The profile could not be saved")), { profile: true })

export const useUploadAuthorPhoto = (projectId, taskId) =>
  useAction(projectId, taskId, (body) => apiService.uploadAuthorPhoto(taskId, body).then(unwrap("The photo could not be uploaded")), { profile: true })

export const useSetAuthorBox = (projectId, taskId) =>
  useAction(projectId, taskId, (body) => apiService.setAuthorBox(taskId, body).then(unwrap("The author box could not be changed")), { profile: true })

/** Who fixes the seven author & schema issues on this project. One live Bridge read on the server (cached 2 minutes). */
export function useAuthorFixEligibility(projectId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.wordpress.authorFixEligibility(projectId),
    queryFn: async () => {
      const response = await apiService.getAuthorFixEligibility(projectId)
      if (!response?.success) throw new Error(response?.message || "Could not check which fixes Odito can make")
      return response.data || null
    },
    enabled: !!projectId && enabled,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: false,
  })
}
