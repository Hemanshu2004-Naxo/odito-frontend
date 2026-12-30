"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiService from '@/lib/apiService'
import { queryKeys } from '@/lib/query/keys'
import { useOptimisticMutation } from '@/lib/optimistic/optimistic'
import { staleTimes, gcTimes } from '@/lib/query/stale-times'

/**
 * Tracked keywords for a project — replaces KeywordDashboard.jsx's manual
 * useState/useEffect + apiService.getProjectRankings() call. Response shape
 * is unchanged (the existing GET /rankings endpoint), so UserAddedKeywords.jsx
 * needs no changes to how it reads `data`.
 */
export function useKeywords(projectId) {
  return useQuery({
    queryKey: queryKeys.keywords.list(projectId),
    queryFn: () => apiService.getProjectRankings(projectId),
    enabled: !!projectId,
    staleTime: staleTimes.DYNAMIC,
    gcTime: gcTimes.DYNAMIC,
  })
}

/** Saved positions now vs. the start of the selected range (database only; changing the range never checks a ranking). */
export function useRankingComparison(projectId, range) {
  return useQuery({
    queryKey: ['keywords', projectId, 'comparison', range],
    queryFn: () => apiService.getRankingComparison(projectId, range),
    enabled: !!projectId,
    staleTime: staleTimes.STANDARD,
    retry: false,
    refetchOnWindowFocus: false,
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey?.[1] === projectId ? previous : undefined),
  })
}

/**
 * One tracked keyword's expanded-row data. `enabled` is true only while the row is open, so nothing is fetched for a collapsed row and
 * nothing is fetched on page load. The key carries the project AND the keyword id: a project switch can never show another project's
 * answer, and re-opening a row inside `staleTime` is answered from memory. Opening a row only READS what is saved; the search data is
 * bought only by the user's explicit "Get search data" (useCollectKeywordDetails). The ranking list above is a separate query and never waits for this one.
 * No abort signal on purpose: collapsing a row mid-load must not cancel a request the server is already paying for.
 */
export function useTrackedKeywordDetails({ projectId, keywordId, enabled }) {
  return useQuery({
    queryKey: queryKeys.keywords.detail(projectId, keywordId),
    queryFn: () => apiService.getTrackedKeywordDetails(projectId, keywordId),
    select: (response) => response?.data ?? null,
    enabled: !!enabled && !!projectId && !!keywordId,
    staleTime: staleTimes.STANDARD,
    gcTime: gcTimes.STANDARD,
    refetchOnWindowFocus: false,
    // The user's "Try again" is the retry policy: an automatic retry would only delay the error (and can repeat a billed provider call).
    retry: false,
  })
}

/**
 * Optimistic INSERT of a placeholder row, but never an optimistic RANK — the
 * distinction the original (non-optimistic) version of this hook was built
 * around still holds: a real DataForSEO lookup runs server-side and its
 * result can't be predicted, so guessing a rank would be actively
 * misleading. What CAN be shown immediately, honestly, is "this keyword now
 * exists and is being checked" — current_rank/best_rank/etc. all stay null
 * on the placeholder, and last_scan_status: 'pending' is a frontend-only
 * value (the database only ever stores 'ok' or 'error' — see
 * buildKeywordUpdate in rankingHistoryService.js) that UserAddedKeywords.jsx
 * renders as a distinct "Scanning…" state, never conflated with "Not
 * ranked" or "Scan Error".
 *
 * The backend call is unchanged and still synchronous (it awaits the real
 * DataForSEO organic+maps lookup before responding) — this only changes
 * when the ROW appears, not when the scan itself runs. On success the
 * placeholder is replaced in-place with the server's own response
 * (data.keyword), which is already the complete, authoritative result — a
 * direct cache write, not a second GET round-trip, since invalidating here
 * would just re-fetch data we already have. On error the placeholder is
 * rolled back (lib/optimistic). No app-wide toast: the add dialog stays open
 * and the Organic Keywords page shows its own message, and adding again there
 * is the retry.
 */
export function useAddKeyword(projectId) {
  const queryClient = useQueryClient()
  const queryKey = queryKeys.keywords.list(projectId)

  const norm = (k) => String(k ?? '').toLowerCase().trim()

  return useOptimisticMutation({
    mutationFn: (keyword) => apiService.addKeyword(projectId, keyword),
    optimistic: {
      group: () => `keywords:${projectId}`,
      entity: (keyword) => `keyword:${projectId}:${norm(keyword)}`,
      patches: (keyword) => [{
        queryKey,
        exact: true,
        update: (old) => {
          if (!old?.data?.[0]) return old
          const placeholder = {
            keyword: keyword.trim(),
            current_rank: null, rank: null, best_rank: null, benchmark_rank: null,
            prev_scan_rank: null, prev_week_rank: null, prev_month_rank: null,
            maps_rank: null, maps_listing: null, ranking_urls: [],
            scan_count: 0, last_scan_status: 'pending', last_scan_error: null,
            last_rescanned_at: null, status: 'pending',
          }
          return { ...old, data: [{ ...old.data[0], keywords: [...(old.data[0].keywords || []), placeholder] }] }
        },
      }],
      reconcile: (response, keyword) => {
        const newKw = response?.data?.keyword
        if (!newKw) return
        queryClient.setQueryData(queryKey, (old) => {
          if (!old?.data?.[0]) return old
          const keywords = (old.data[0].keywords || []).map((k) => (norm(k.keyword) === norm(keyword) ? newKw : k))
          return { ...old, data: [{ ...old.data[0], keywords, usage: response.data.usage ?? old.data[0].usage }] }
        })
      },
      // A project with no ranking document yet has nothing in the cache to
      // patch (data: []). The backend just created that document while adding
      // the keyword, so the only correct move is to refetch — patching a
      // missing document silently did nothing and left the table empty
      // ("No tracked keywords yet") even though the keyword was saved.
      invalidate: (_keyword, response) => (response?.data?.keyword && queryClient.getQueryData(queryKey)?.data?.[0] ? [] : [queryKey]),
      toast: false,
    },
  })
}

/**
 * Optimistic (lib/optimistic): the row goes at once; the delete is sent after the 5 s Undo toast (several deletes share
 * one toast); a refusal brings the row back with a Retry toast. The list is refetched once nothing else is in flight,
 * and the keyword details cache is dropped after a real delete.
 */
export function useDeleteKeyword(projectId) {
  const queryClient = useQueryClient()
  const queryKey = queryKeys.keywords.list(projectId)
  const norm = (k) => String(k ?? '').toLowerCase().trim()

  return useOptimisticMutation({
    mutationFn: (keyword) => apiService.deleteKeyword(projectId, keyword),
    optimistic: {
      group: () => `keywords:${projectId}`,
      entity: (keyword) => `keyword:${projectId}:${norm(keyword)}`,
      patches: (keyword) => [{
        queryKey,
        exact: true,
        update: (old) => {
          if (!old?.data?.[0]?.keywords) return old
          return { ...old, data: [{ ...old.data[0], keywords: old.data[0].keywords.filter((k) => norm(k.keyword) !== norm(keyword)) }] }
        },
      }],
      undo: { group: () => `keywords-delete:${projectId}`, message: (n) => (n === 1 ? 'Keyword removed' : `${n} keywords removed`) },
      invalidate: () => [queryKey],
      errorMessage: "Couldn't remove the keyword.",
    },
    onSuccess: () => queryClient.removeQueries({ queryKey: queryKeys.keywords.details(projectId) }),
  })
}

/** The user's explicit "Get search data" for one tracked keyword: at most one billed call, then the row shows the saved answer. */
export function useCollectKeywordDetails(projectId, keywordId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiService.refreshTrackedKeywordDetails(projectId, keywordId),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.keywords.detail(projectId, keywordId), res)
    },
  })
}
