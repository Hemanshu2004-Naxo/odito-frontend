"use client"

import { useEffect, useRef } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import apiService from "@/lib/apiService"
import { queryKeys } from "@/lib/query/keys"
import { progressPollMs } from "@/lib/pageIndexing"

/** "Why pages aren't indexed" on the Search Console page. Reading never calls Google: a background job does, after a scan is started. */

export function usePageIndexingProgress(projectId) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: queryKeys.searchConsole.indexingProgress(projectId),
    queryFn: () => apiService.getPageIndexingProgress(projectId),
    enabled: !!projectId,
    staleTime: 0,
    refetchInterval: (q) => progressPollMs(q.state.data?.data),
  })
  // The table and the open list follow the job: read them again whenever it moved on.
  const p = query.data?.data
  const mark = p ? `${p.status}|${p.done}|${p.total}|${p.recheckPending}` : null
  const last = useRef(null)
  useEffect(() => {
    if (mark && last.current && mark !== last.current) {
      queryClient.invalidateQueries({ queryKey: queryKeys.searchConsole.indexingSummary(projectId) })
      queryClient.invalidateQueries({ queryKey: [...queryKeys.searchConsole.indexing(projectId), "urls"] })
    }
    if (mark) last.current = mark
  }, [mark, projectId, queryClient])
  return query
}

export function usePageIndexingSummary(projectId) {
  return useQuery({
    queryKey: queryKeys.searchConsole.indexingSummary(projectId),
    queryFn: () => apiService.getPageIndexingSummary(projectId),
    enabled: !!projectId,
    staleTime: 0,
  })
}

export function usePageIndexingUrls(projectId, params) {
  return useQuery({
    queryKey: queryKeys.searchConsole.indexingUrls(projectId, params),
    queryFn: () => apiService.getPageIndexingUrls(projectId, params),
    enabled: !!projectId,
    staleTime: 0,
    placeholderData: keepPreviousData,
  })
}

function useIndexingMutation(projectId, mutationFn) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.searchConsole.indexing(projectId) }),
  })
}
export const useStartIndexingScan = (projectId) => useIndexingMutation(projectId, () => apiService.startPageIndexingScan(projectId))
export const useRecheckIndexingUrl = (projectId) => useIndexingMutation(projectId, (urlId) => apiService.recheckPageIndexingUrl(projectId, urlId))
export const useMarkIndexingFixed = (projectId) => useIndexingMutation(projectId, ({ urlId, fixed }) => apiService.setPageIndexingFixed(projectId, urlId, fixed))
export const useImportIndexingExport = (projectId) => useIndexingMutation(projectId, (file) => apiService.importPageIndexingExport(projectId, file))
