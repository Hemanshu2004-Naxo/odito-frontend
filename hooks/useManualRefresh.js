"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import seoScanService from "@/services/seoScanService"

/**
 * The user's explicit refresh of a report's data: one queue, one lock, one worker. A collection already running for the same page is joined
 * instead of started again. It only queues; it never waits for the provider, and the page keeps showing the saved data.
 */
export function useManualRefresh(projectId, page) {
  const qc = useQueryClient()
  const m = useMutation({
    mutationFn: () => seoScanService.refresh(projectId, page),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["seo-scan", projectId] })
      qc.invalidateQueries({ queryKey: ["seo-page-status", projectId] })
    },
  })
  const result = m.data?.data ?? (m.error ? (m.error.data ?? { accepted: false, reason: m.error.code ?? "ERROR", retryAt: null }) : null)
  return { refresh: () => m.mutate(), pending: m.isPending, result }
}
