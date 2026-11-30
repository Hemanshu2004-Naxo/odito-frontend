"use client"

import { useQuery } from "@tanstack/react-query"
import seoScanService from "@/services/seoScanService"
import { staleTimes } from "@/lib/query/stale-times"

/**
 * Saved figures now vs. the start of the selected range, for the datasets (`parts`) a report's cards show. MongoDB only: changing the range
 * reads, it never collects. The previous range's answer stays on screen (`isUpdating`) while the next one is read. Keyed by project, so another
 * project's figures can never be shown; useSeoScan marks it stale when a collection finishes.
 */
export const reportComparisonKey = (projectId, parts, range) => ["report-comparison", projectId, [...parts].sort().join(","), range]

export function useReportComparison(projectId, parts, range) {
  const q = useQuery({
    queryKey: reportComparisonKey(projectId, parts, range),
    queryFn: ({ signal }) => seoScanService.compare(projectId, { parts, range }, { signal }),
    enabled: Boolean(projectId) && parts.length > 0,
    staleTime: staleTimes.STANDARD,
    retry: false,
    refetchOnWindowFocus: false,
    // Only between ranges of the SAME project: one project's figures are never carried into another.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey?.[1] === projectId ? previous : undefined),
  })
  const data = q.data?.data ?? null
  const part = (name) => data?.parts?.[name] ?? null
  return {
    status: data ? "success" : q.isError ? "error" : "loading",
    /** The range the figures on screen belong to (the previous one while the next is being read). */
    range: data?.range ?? range,
    isUpdating: q.isPlaceholderData && q.isFetching,
    part,
    /** True when at least two snapshots of any of these datasets are saved. */
    hasHistory: parts.some((p) => (part(p)?.history ?? 0) > 1),
    refetch: () => q.refetch(),
  }
}
