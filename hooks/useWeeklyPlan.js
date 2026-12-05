"use client"

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import weeklyTasksService from '@/services/weeklyTasksService'

export const weeklyKeys = Object.freeze({
  all: (projectId) => ['weekly-tasks', projectId],
  current: (projectId) => ['weekly-tasks', projectId, 'current'],
  task: (projectId, taskId) => ['weekly-tasks', projectId, 'task', taskId],
  settings: (projectId) => ['weekly-tasks', projectId, 'settings'],
  history: (projectId) => ['weekly-tasks', projectId, 'history'],
  plan: (projectId, planId) => ['weekly-tasks', projectId, 'plan', planId],
})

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

/** One mutation per action; every success refreshes the task and the board (the server is the source of truth). */
export function useWeeklyAction(projectId, taskId) {
  const qc = useQueryClient()
  const onSuccess = (data) => {
    if (data?.task && data?.changes) qc.setQueryData(weeklyKeys.task(projectId, taskId), data)
    else qc.invalidateQueries({ queryKey: weeklyKeys.task(projectId, taskId) })
    qc.invalidateQueries({ queryKey: weeklyKeys.current(projectId) })
  }
  const preview = useMutation({ mutationFn: (values) => weeklyTasksService.preview(projectId, taskId, values), onSuccess })
  const approve = useMutation({ mutationFn: (changes) => weeklyTasksService.approve(projectId, taskId, changes), onSuccess })
  const apply = useMutation({ mutationFn: () => weeklyTasksService.apply(projectId, taskId), onSuccess })
  const undo = useMutation({ mutationFn: (changeIds) => weeklyTasksService.undo(projectId, taskId, changeIds), onSuccess })
  const markDone = useMutation({ mutationFn: () => weeklyTasksService.markDone(projectId, taskId), onSuccess })
  const unmark = useMutation({ mutationFn: () => weeklyTasksService.unmark(projectId, taskId), onSuccess })
  const skip = useMutation({ mutationFn: ({ reason, note }) => weeklyTasksService.skip(projectId, taskId, reason, note), onSuccess })
  const snooze = useMutation({ mutationFn: (weeks) => weeklyTasksService.snooze(projectId, taskId, weeks), onSuccess })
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

export function useSaveWeeklySettings(projectId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (settings) => weeklyTasksService.putSettings(projectId, settings),
    onSuccess: (data) => { qc.setQueryData(weeklyKeys.settings(projectId), data) },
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
