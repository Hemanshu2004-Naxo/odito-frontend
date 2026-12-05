"use client"

import { useQuery } from "@tanstack/react-query"
import seoScanService from "@/services/seoScanService"

const ACTIVE = ["pending", "queued", "running"]
const isActive = (scan) => Boolean(scan) && ACTIVE.includes(scan.status)

/**
 * Whether a collection of THIS page's data is queued or running right now (for example the one queued when the project was created). Read-only:
 * it shares the report bar's cached queries (page status + scan list, which the bar's useSeoScan keeps polling), so it adds no requests of its
 * own and never starts anything. Kept apart from usePageData so a page does not pull in the socket client.
 */
export function usePageCollecting(projectId, page) {
  const enabled = Boolean(projectId) && Boolean(page)
  const status = useQuery({
    queryKey: ["seo-page-status", projectId, page],
    queryFn: ({ signal }) => seoScanService.status(projectId, page, { signal }),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const scans = useQuery({
    queryKey: ["seo-scan", projectId],
    queryFn: ({ signal }) => seoScanService.list(projectId, { signal }),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
  })
  return collectingFrom(status.data?.data, scans.data?.data?.scans)
}

/** Pure: the newest scan when the list was read (else the scan the status answered with) is active and collects a dataset of the page. */
export function collectingFrom(pageData, scans) {
  const ids = new Set((pageData?.datasets ?? []).map((d) => d.id))
  const covers = (scan) => (scan?.datasets ?? []).some((d) => ids.has(d.id))
  const scan = Array.isArray(scans) ? scans[0] : pageData?.scan
  return isActive(scan) && covers(scan)
}
