"use client"

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import weeklyTasksService from '@/services/weeklyTasksService'
import { useOptimisticMutation } from '@/lib/optimistic/optimistic'

export const weeklyKeys = Object.freeze({
  all: (projectId) => ['weekly-tasks', projectId],
  current: (projectId) => ['weekly-tasks', projectId, 'current'],
  task: (projectId, taskId) => ['weekly-tasks', projectId, 'task', taskId],
  settings: (projectId) => ['weekly-tasks', projectId, 'settings'],
  history: (projectId) => ['weekly-tasks', projectId, 'history'],
  plan: (projectId, planId) => ['weekly-tasks', projectId, 'plan', planId],
  video: (projectId) => ['weekly-tasks', projectId, 'video'],
})

const VIDEO_IN_FLIGHT = new Set(['PENDING', 'PROCESSING'])

/** This week's video; polls every 3 s while it is being made. */
export function useWeeklyVideo(projectId, enabled = true) {
  return useQuery({
    queryKey: weeklyKeys.video(projectId),
    queryFn: () => weeklyTasksService.getVideo(projectId),
    enabled: !!projectId && enabled,
    staleTime: 10_000,
    refetchInterval: (query) => (VIDEO_IN_FLIGHT.has(query.state.data?.video?.status) ? 3_000 : false),
  })
}

export function useCreateWeeklyVideo(projectId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (regenerate = false) => weeklyTasksService.createVideo(projectId, regenerate),
    onSuccess: (data) => qc.setQueryData(weeklyKeys.video(projectId), { success: true, video: data.video }),
  })
}

/** This week's plan (null until generated) + last week's open tasks that were not carried. */
export function useWeeklyPlan(projectId) {
  return useQuery({
    queryKey: weeklyKeys.current(projectId),
    queryFn: () => weeklyTasksService.getCurrent(projectId),
    enabled: !!projectId,
    staleTime: 30_000,
  })
}

export function useWeeklyTask(projectId, taskId) {
  return useQuery({
    queryKey: weeklyKeys.task(projectId, taskId),
    queryFn: () => weeklyTasksService.getTask(projectId, taskId),
    enabled: !!projectId && !!taskId,
    staleTime: 10_000,
  })
}

/** Puts a task's new status into the open task and the board (this week's tasks and last week's open ones). */
function weeklyStatusPatches(projectId, taskId, status, extra = {}) {
  const patch = (t) => (t?.id === taskId ? { ...t, status, ...extra } : t)
  return [
    { queryKey: weeklyKeys.task(projectId, taskId), exact: true, update: (old) => (old?.task ? { ...old, task: patch(old.task) } : old) },
    {
      queryKey: weeklyKeys.current(projectId),
      exact: true,
      update: (old) => {
        if (!old) return old
        const next = { ...old }
        if (Array.isArray(old.tasks)) next.tasks = old.tasks.map(patch)
        if (Array.isArray(old.previous?.openTasks)) next.previous = { ...old.previous, openTasks: old.previous.openTasks.map(patch) }
        return next
      },
    },
  ]
}

/**
 * One mutation per action; every success refreshes the task and the board (the server is the source of truth).
 * Mark done / not done / skip / snooze are optimistic (lib/optimistic): the board moves the card at once, a refusal
 * (e.g. 409 "This task changed") puts it back and the app-wide toast says why, with Retry. Preview / approve / apply /
 * undo change the live site and the agent hand-off returns a run id, so they wait for the server.
 */
export function useWeeklyAction(projectId, taskId) {
  const qc = useQueryClient()
  const onSuccess = (data) => {
    if (data?.task && data?.changes) qc.setQueryData(weeklyKeys.task(projectId, taskId), data)
    else qc.invalidateQueries({ queryKey: weeklyKeys.task(projectId, taskId) })
    qc.invalidateQueries({ queryKey: weeklyKeys.current(projectId) })
    qc.invalidateQueries({ queryKey: weeklyKeys.video(projectId) }) // "tasks changed since this video"
  }
  const statusChange = (status, errorMessage, extra) => ({
    group: () => `weekly:${projectId}`,
    entity: () => `weekly-task:${taskId}`, // last click wins: "Mark done" then "Not done yet" ends on the second
    patches: (vars) => weeklyStatusPatches(projectId, taskId, status, typeof extra === 'function' ? extra(vars) : extra),
    reconcile: (data) => { if (data?.task && data?.changes) qc.setQueryData(weeklyKeys.task(projectId, taskId), data) },
    // The task is refetched too when the answer didn't carry it, and after a refusal (it may have changed on the server).
    invalidate: (_vars, data) => [weeklyKeys.current(projectId), weeklyKeys.video(projectId), ...(data?.task && data?.changes ? [] : [weeklyKeys.task(projectId, taskId)])],
    errorMessage,
  })
  // One scope per task: its status changes reach the server in the order they were clicked.
  const scope = { id: `weekly-task:${projectId}:${taskId}` }
  const preview = useMutation({ mutationFn: (values) => weeklyTasksService.preview(projectId, taskId, values), onSuccess })
  const approve = useMutation({ mutationFn: (changes) => weeklyTasksService.approve(projectId, taskId, changes), onSuccess })
  const apply = useMutation({ mutationFn: () => weeklyTasksService.apply(projectId, taskId), onSuccess })
  const undo = useMutation({ mutationFn: (changeIds) => weeklyTasksService.undo(projectId, taskId, changeIds), onSuccess })
  const markDone = useOptimisticMutation({ scope, mutationFn: () => weeklyTasksService.markDone(projectId, taskId), optimistic: statusChange('in_progress', "Couldn't mark the task done.", () => ({ userMarkedDoneAt: new Date().toISOString() })) })
  const unmark = useOptimisticMutation({ scope, mutationFn: () => weeklyTasksService.unmark(projectId, taskId), optimistic: statusChange('suggested', "Couldn't reopen the task.", { userMarkedDoneAt: null }) })
  const skip = useOptimisticMutation({ scope, mutationFn: ({ reason, note }) => weeklyTasksService.skip(projectId, taskId, reason, note), optimistic: statusChange('skipped', "Couldn't skip the task.") })
  const snooze = useOptimisticMutation({ scope, mutationFn: (weeks) => weeklyTasksService.snooze(projectId, taskId, weeks), optimistic: statusChange('snoozed', "Couldn't snooze the task.", (weeks) => ({ snoozedUntil: new Date(Date.now() + weeks * 7 * 86400000).toISOString() })) })
  const agent = useMutation({ mutationFn: () => weeklyTasksService.agent(projectId, taskId), onSuccess })
  return { preview, approve, apply, undo, markDone, unmark, skip, snooze, agent }
}

export function useGenerateWeeklyPlan(projectId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => weeklyTasksService.generate(projectId),
    onSuccess: () => qc.invalidateQueries({ queryKey: weeklyKeys.all(projectId) }),
  })
}

export function useWeeklySettings(projectId) {
  return useQuery({
    queryKey: weeklyKeys.settings(projectId),
    queryFn: () => weeklyTasksService.getSettings(projectId),
    enabled: !!projectId,
    staleTime: 60_000,
  })
}

/** Optimistic: the saved values show at once; a refusal puts the old ones back with a Retry toast. */
export function useSaveWeeklySettings(projectId) {
  const qc = useQueryClient()
  return useOptimisticMutation({
    mutationFn: (settings) => weeklyTasksService.putSettings(projectId, settings),
    scope: { id: `weekly-settings:${projectId}` },
    optimistic: {
      group: () => `weekly-settings:${projectId}`,
      entity: (changes) => `weekly-settings:${projectId}:${Object.keys(changes).sort()}`,
      patches: (changes) => [{ queryKey: weeklyKeys.settings(projectId), exact: true, update: (old) => (old?.settings ? { ...old, settings: { ...old.settings, ...changes } } : old) }],
      reconcile: (data) => { if (data?.settings) qc.setQueryData(weeklyKeys.settings(projectId), data) },
      invalidate: () => [weeklyKeys.settings(projectId)],
      errorMessage: "Couldn't save the weekly settings.",
    },
  })
}

/** Past plans, newest first (summary). */
export function useWeeklyHistory(projectId) {
  return useQuery({
    queryKey: weeklyKeys.history(projectId),
    queryFn: () => weeklyTasksService.listPlans(projectId, 26),
    enabled: !!projectId,
    staleTime: 60_000,
  })
}

/** One week with its tasks (read-only). */
export function useWeeklyPlanById(projectId, planId) {
  return useQuery({
    queryKey: weeklyKeys.plan(projectId, planId),
    queryFn: () => weeklyTasksService.getPlan(projectId, planId),
    enabled: !!projectId && !!planId,
    staleTime: 60_000,
  })
}
