"use client"

import { useQuery } from '@tanstack/react-query'
import apiService from '@/lib/apiService'
import { queryKeys } from '@/lib/query/keys'
import { staleTimes, gcTimes } from '@/lib/query/stale-times'

/** System Admin AI Usage — read only (Claude + DataForSEO calls logged in llm_calls). */

export function useAiUsageSummary(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.systemAdmin.aiUsage.summary(params),
    queryFn: () => apiService.getSystemAdminAiUsage('summary', params),
    enabled,
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
    placeholderData: (previousData) => previousData,
  })
}

export function useAiUsageUsers(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.systemAdmin.aiUsage.users(params),
    queryFn: () => apiService.getSystemAdminAiUsage('users', params),
    enabled,
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
    placeholderData: (previousData) => previousData,
  })
}

export function useAiUsageRuns(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.systemAdmin.aiUsage.runs(params),
    queryFn: () => apiService.getSystemAdminAiUsage('runs', params),
    enabled,
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
    placeholderData: (previousData) => previousData,
  })
}

/** Individual calls (Claude + DataForSEO) with the type / user / model / purpose / project / status filters. */
export function useAiUsageCalls(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.systemAdmin.aiUsage.calls(params),
    queryFn: () => apiService.getSystemAdminAiUsage('calls', params),
    enabled,
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
    placeholderData: (previousData) => previousData,
  })
}

/** What the call filters offer for the range: models, purposes / DataForSEO endpoints, projects. */
export function useAiUsageFilters(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.systemAdmin.aiUsage.filters(params),
    queryFn: () => apiService.getSystemAdminAiUsage('filters', params),
    enabled,
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
    placeholderData: (previousData) => previousData,
  })
}

export function useAiUsageRun(runId) {
  return useQuery({
    queryKey: queryKeys.systemAdmin.aiUsage.run(runId),
    queryFn: () => apiService.getSystemAdminAiUsageRun(runId),
    enabled: !!runId,
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
  })
}
