"use client"

import { useQuery } from "@tanstack/react-query"
import domainOverviewService, { DEFAULT_HISTORY_MONTHS } from "@/services/domainOverviewService"
import { describeSectionError } from "@/lib/describeSectionError"
import { queryKeys } from "@/lib/query/keys"
import { staleTimes } from "@/lib/query/stale-times"

/**
 * Data layer for the Traffic page: the saved monthly history (the same query as the Domain Overview's, so moving between them makes no request)
 * and the saved current domain metrics (also shared). Both are database reads; nothing here collects. The selected range only changes which
 * saved points are shown (see lib/reporting/organicSeries.js).
 */

/** @typedef {import("@/components/dashboard/domain-overview/types").SectionState} SectionState */

const common = { staleTime: staleTimes.STANDARD, retry: false, refetchOnWindowFocus: false }

const toState = (q) => {
  const envelope = q.data?.data ?? null
  return {
    status: envelope ? "success" : q.isError ? "error" : "loading",
    data: envelope,
    error: q.isError ? { message: describeSectionError(q.error), code: q.error?.code ?? null } : null,
    isFetching: q.isFetching,
    refetch: () => q.refetch(),
  }
}

export function useTrafficHistory(projectId) {
  const history = useQuery({
    ...common,
    queryKey: queryKeys.domainOverview.history(projectId, DEFAULT_HISTORY_MONTHS),
    queryFn: ({ signal }) => domainOverviewService.getSection(projectId, "history", { refresh: false, months: DEFAULT_HISTORY_MONTHS }, { signal }),
    enabled: !!projectId,
  })
  const rank = useQuery({
    ...common,
    queryKey: queryKeys.domainOverview.section(projectId, "rank-overview"),
    queryFn: ({ signal }) => domainOverviewService.getSection(projectId, "rank-overview", { refresh: false }, { signal }),
    enabled: !!projectId,
  })
  return { state: toState(history), rank: toState(rank) }
}
