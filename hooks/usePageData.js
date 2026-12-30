"use client"

import { useQuery } from "@tanstack/react-query"
import seoScanService from "@/services/seoScanService"
import { isActive, useSeoScan } from "@/hooks/useSeoScan"
import { staleTimes } from "@/lib/query/stale-times"

/**
 * Where the saved data of the report on screen stands: when it was last collected, whether a collection is running, the last failure.
 * Viewing a report only READS (GET /seo-data/status, MongoDB): it never queues or starts anything. The one thing that does is the user's
 * explicit refresh (useManualRefresh). Progress and completion of a running collection come from useSeoScan, which refreshes exactly the
 * queries a completed dataset feeds.
 */
export function usePageData(projectId, page) {
  const scans = useSeoScan(projectId)
  const q = useQuery({
    queryKey: ["seo-page-status", projectId, page],
    queryFn: ({ signal }) => seoScanService.status(projectId, page, { signal }),
    enabled: Boolean(projectId) && Boolean(page),
    staleTime: staleTimes.STANDARD,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const data = q.data?.data ?? null
  // The collection of THIS page's data: the live scan when it covers the page, else the one the status answered with (until the list is read).
  const ids = new Set((data?.datasets ?? []).map((d) => d.id))
  const covers = (scan) => (scan?.datasets ?? []).some((d) => ids.has(d.id))
  const listed = isActive(scans.latest) && covers(scans.latest) ? scans.latest : null
  const answered = scans.status !== "ready" && isActive(data?.scan) && covers(data.scan) ? data.scan : null
  return {
    status: data ? "ready" : q.isError ? "error" : "loading",
    data,
    scan: listed ?? answered,
    collecting: Boolean(listed ?? answered),
    refetch: () => q.refetch(),
  }
}
