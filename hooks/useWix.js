"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiService from '@/lib/apiService'
import { staleTimes } from '@/lib/query/stale-times'
import { agentKeys } from '@/hooks/useAgent'

/** Query keys for the Wix connection (own namespace). */
export const wixKeys = Object.freeze({
  all: (projectId) => ['wix', projectId],
  status: (projectId) => ['wix', projectId, 'status'],
  homepageSeo: (projectId) => ['wix', projectId, 'homepage-seo'],
})

const invalidateWix = (qc, projectId) => qc.invalidateQueries({ queryKey: wixKeys.all(projectId) })

export function useWixStatus(projectId) {
  return useQuery({
    queryKey: wixKeys.status(projectId),
    queryFn: () => apiService.getWixStatus(projectId),
    enabled: !!projectId,
    staleTime: staleTimes.STANDARD,
  })
}

export function useConnectWix(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (values) => apiService.connectWix(projectId, values), onSuccess: () => invalidateWix(qc, projectId) })
}

/** Test Connection: lists the site's pages in Wix and matches the published homepage. */
export function useTestWixConnection(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => apiService.testWixConnection(projectId), onSettled: () => invalidateWix(qc, projectId) })
}

export function useDisconnectWix(projectId) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => apiService.disconnectWix(projectId), onSuccess: () => invalidateWix(qc, projectId) })
}

/** Live + saved homepage title/description (reads Wix and the public homepage: fetched only when shown). */
export function useWixHomepageSeo(projectId, { enabled = true } = {}) {
  return useQuery({
    queryKey: wixKeys.homepageSeo(projectId),
    queryFn: () => apiService.getWixHomepageSeo(projectId),
    enabled: !!projectId && enabled,
    staleTime: staleTimes.DYNAMIC,
    retry: false,
  })
}

export function useProposeWixHomepageSeo(projectId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values) => apiService.proposeWixHomepageSeo(projectId, values),
    onSuccess: () => { qc.invalidateQueries({ queryKey: agentKeys.all(projectId) }); invalidateWix(qc, projectId) },
  })
}

export function useRecheckWixChange(projectId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (changeId) => apiService.recheckWixChange(projectId, changeId),
    onSettled: () => { qc.invalidateQueries({ queryKey: agentKeys.all(projectId) }); invalidateWix(qc, projectId) },
  })
}
