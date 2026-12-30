"use client"

import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import apiService from '@/lib/apiService'
import { useOptimisticMutation } from '@/lib/optimistic/optimistic'

/**
 * Calendar v5 month plan (stage B). The server decides every slot (date, time, format, pillar, key date) and the AI plans the rows;
 * the user edits and approves them. With the server flag off, GET answers { enabled: false } and nothing else is called.
 */

export const monthPlanKey = (projectId) => ['social', 'month-plan', projectId]
const POLL_MS = 2000

export function useMonthPlan(projectId) {
  return useQuery({
    queryKey: monthPlanKey(projectId),
    queryFn: async () => (await apiService.getSocialMonthPlan(projectId))?.data || null,
    enabled: !!projectId,
    // polls while the plan is being made, and while its posts are being written (stage C)
    refetchInterval: (q) => (q.state.data?.plan?.status === 'generating' || q.state.data?.posts?.status === 'generating' ? POLL_MS : false),
    refetchIntervalInBackground: false,
  })
}

export function useMonthPlanPreview(projectId, choices, { enabled = true } = {}) {
  return useQuery({
    queryKey: [...monthPlanKey(projectId), 'preview', JSON.stringify(choices || {})],
    queryFn: async () => (await apiService.previewSocialMonthPlan(projectId, choices))?.data || null,
    enabled: !!projectId && enabled,
    staleTime: 60_000,
    retry: false,
    placeholderData: keepPreviousData,
  })
}

const setPlan = (queryClient, projectId) => (plan) => {
  if (!plan) return
  queryClient.setQueryData(monthPlanKey(projectId), (old) => (old ? { ...old, plan } : old))
}

export function useStartMonthPlan(projectId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (choices) => (await apiService.startSocialMonthPlan(projectId, choices))?.data,
    onSuccess: (data) => setPlan(queryClient, projectId)(data?.plan),
    onSettled: () => queryClient.invalidateQueries({ queryKey: monthPlanKey(projectId), exact: true }),
  })
}

/**
 * `{ planId, slot, fields }`. Optimistic (lib/optimistic): the row shows the edit at once; edits go out in order and the
 * server's plan (with its recomputed similarity flags and mix) replaces the guess; a refusal puts the row back with Retry.
 */
export function useUpdateMonthPlanRow(projectId) {
  const queryClient = useQueryClient()
  return useOptimisticMutation({
    mutationFn: async ({ planId, slot, fields }) => (await apiService.updateSocialMonthPlanRow(projectId, planId, slot, fields))?.data,
    scope: { id: `month-plan-rows:${projectId}` },
    optimistic: {
      group: () => `month-plan:${projectId}`,
      entity: ({ slot, fields }) => `month-plan-row:${projectId}:${slot}:${Object.keys(fields).sort()}`,
      patches: ({ slot, fields }) => [{
        queryKey: monthPlanKey(projectId),
        exact: true,
        update: (old) => (Array.isArray(old?.plan?.rows)
          ? { ...old, plan: { ...old.plan, rows: old.plan.rows.map((r) => (r.slot === slot ? { ...r, ...fields } : r)) } }
          : old),
      }],
      reconcile: (plan) => setPlan(queryClient, projectId)(plan),
      invalidate: () => [monthPlanKey(projectId)],
      errorMessage: (vars) => `Couldn't save post ${vars.slot + 1}.`,
    },
  })
}

export function useApproveMonthPlan(projectId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (planId) => (await apiService.approveSocialMonthPlan(projectId, planId))?.data,
    // Same scope as row edits: an approval clicked right after an edit reaches the server after that edit.
    scope: { id: `month-plan-rows:${projectId}` },
    onSuccess: setPlan(queryClient, projectId),
  })
}

/** Stage C: "Write the posts" for an approved plan. The answer's posts state is put in the cache so polling starts at once. */
export function useWritePosts(projectId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (planId) => (await apiService.writeSocialMonthPlanPosts(projectId, planId))?.data,
    onSuccess: (data) => { if (data?.posts) queryClient.setQueryData(monthPlanKey(projectId), (old) => (old ? { ...old, posts: data.posts } : old)) },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: monthPlanKey(projectId), exact: true })
      queryClient.invalidateQueries({ queryKey: ['social', 'content-calendar', projectId], exact: true })
    },
  })
}

/** A stopped (partial) post writing continues with the calendar's own resume: only the missing posts are written. */
export function useResumePosts(projectId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => (await apiService.resumeSocialContentCalendar(projectId))?.data,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: monthPlanKey(projectId), exact: true })
      queryClient.invalidateQueries({ queryKey: ['social', 'content-calendar', projectId], exact: true })
    },
  })
}

export function useUpdateCalendarSettings(projectId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (settings) => (await apiService.updateSocialCalendarSettings(projectId, settings))?.data,
    onSuccess: (settings) => queryClient.setQueryData(monthPlanKey(projectId), (old) => (old ? { ...old, settings } : old)),
  })
}
