"use client"

import { Skeleton } from '@/components/ui/skeleton'
import { describeApiError } from '@/lib/socialMedia/failureMessages'

/**
 * Loading / error / no-project shell around the Social business profile query,
 * shared by Connect Accounts and Settings so both behave identically.
 * `children(data)` receives `{ resolvedProfile, editableProfile, googleStatus }`.
 */
export function SocialBusinessProfileBoundary({ projectId, query, children }) {
  if (!projectId) {
    return (
      <div className="rounded-card border border-line bg-card px-6 py-8 text-center " data-testid="profile-no-project">
        <p className="text-sm font-semibold text-text-soft">No project selected</p>
        <p className="mt-1 text-sm text-text-faint">Select a project to see and edit its business profile.</p>
      </div>
    )
  }

  if (query.isLoading) {
    return (
      <div className="space-y-4" data-testid="profile-loading" aria-busy="true">
        <Skeleton className="h-24 rounded-card bg-track" aria-label="Loading business profile" />
        <Skeleton className="h-64 rounded-card bg-track" />
      </div>
    )
  }

  if (query.isError && !query.data) {
    return (
      <div role="alert" className="flex flex-col items-center gap-2 rounded-card border border-poor-border bg-poor-surface px-4 py-8 text-center" data-testid="profile-error">
        <p className="text-sm font-semibold text-poor-ink">Couldn&apos;t load your business profile</p>
        <p className="max-w-md text-sm text-poor-ink">{describeApiError(query.error, 'The request to Odito failed. Nothing was changed.').message}</p>
        <button
          type="button"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
          className="mt-1 rounded-control border border-poor-border bg-card px-4 py-2 text-sm font-semibold text-poor-ink transition-colors hover:bg-poor-surface disabled:cursor-not-allowed disabled:opacity-70"
        >
          {query.isFetching ? 'Retrying…' : 'Try again'}
        </button>
      </div>
    )
  }

  if (!query.data) return null
  return children(query.data)
}

export default SocialBusinessProfileBoundary
