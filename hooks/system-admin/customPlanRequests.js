"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiService from '@/lib/apiService'
import { queryKeys } from '@/lib/query/keys'
import { staleTimes, gcTimes } from '@/lib/query/stale-times'
import { useOptimisticMutation } from '@/lib/optimistic/optimistic'

export function useAdminCustomPlanRequests(params = {}) {
  return useQuery({
    queryKey: queryKeys.systemAdmin.customPlanRequests.list(params),
    queryFn: () => apiService.getSystemAdminCustomPlanRequests(params),
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
    placeholderData: (previousData) => previousData,
  })
}

export function useAdminCustomPlanRequest(id) {
  return useQuery({
    queryKey: queryKeys.systemAdmin.customPlanRequests.detail(id),
    queryFn: () => apiService.getSystemAdminCustomPlanRequestDetail(id),
    enabled: !!id,
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
  })
}

/**
 * These two mutations call the EXISTING adminUpdateCustomPlanRequestStatus/
 * adminAddCustomPlanRequestNote endpoints (see apiService.js) — no new
 * backend logic. On success they invalidate this request's detail + the
 * list (status/company columns can change), same shape as
 * useInvalidateAfterSubscriptionChange in subscriptions.js.
 */
function useInvalidateAfterCustomPlanRequestChange() {
  const queryClient = useQueryClient()
  return (id) => {
    queryClient.invalidateQueries({ queryKey: ['system-admin', 'custom-plan-requests', 'list'] })
    queryClient.invalidateQueries({ queryKey: queryKeys.systemAdmin.customPlanRequests.detail(id) })
  }
}

/**
 * Optimistic (lib/optimistic): the list row and the detail badge show the new status at once; a refusal puts the old one back with a
 * Retry toast; the list + detail are refetched once nothing else for this request is in flight.
 */
export function useUpdateCustomPlanRequest() {
  const setStatus = (id, status) => (r) => (r?.id === id || r?._id === id ? { ...r, status } : r)
  return useOptimisticMutation({
    mutationFn: ({ id, status }) => apiService.adminUpdateCustomPlanRequestStatus(id, status),
    scope: { id: 'admin-custom-plan-request-status' },
    optimistic: {
      group: ({ id }) => `admin-custom-plan-request:${id}`,
      patches: ({ id, status }) => [
        {
          queryKey: ['system-admin', 'custom-plan-requests', 'list'],
          update: (old) => (Array.isArray(old?.data?.requests) ? { ...old, data: { ...old.data, requests: old.data.requests.map(setStatus(id, status)) } } : old),
        },
        { queryKey: queryKeys.systemAdmin.customPlanRequests.detail(id), exact: true, update: (old) => (old?.data ? { ...old, data: setStatus(id, status)(old.data) } : old) },
      ],
      invalidate: ({ id }) => [['system-admin', 'custom-plan-requests', 'list'], queryKeys.systemAdmin.customPlanRequests.detail(id)],
      errorMessage: "Couldn't update the request status.",
    },
  })
}

export function useAddCustomPlanRequestNote() {
  const invalidate = useInvalidateAfterCustomPlanRequestChange()
  return useMutation({
    mutationFn: ({ id, note }) => apiService.adminAddCustomPlanRequestNote(id, note),
    onSuccess: (_data, { id }) => invalidate(id),
  })
}
