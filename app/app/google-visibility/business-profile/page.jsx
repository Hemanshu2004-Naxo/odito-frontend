"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useProject } from '@/contexts/ProjectContext'
import {
  useBusinessProfileStatus,
  useBusinessProfileAccounts,
  useBusinessProfileLocations,
  useSelectBusinessProfile,
  useBusinessProfileDetails,
  useBusinessProfileTrends,
  useBusinessProfileMedia,
  useBusinessProfileRating,
  useSyncBusinessProfile,
  useProjectBrandAsset,
} from '@/hooks/useDashboardQueries'
import {
  buildKpisFromTrends,
  buildCustomerActionsFromTrends,
} from '@/lib/businessProfileTrends'
import { buildRecentActivityFromSyncTimestamps } from '@/lib/businessProfileActivity'
import { csvCell, downloadCsv } from '@/components/dashboard/referring-domains/exportCsv'
import { awaitingReply, completeness, monthlyRows, monthlyToCsv, totalActions } from '@/components/dashboard/google-visibility/business-profile/profileView'

import AnalyticsFilters from '@/components/dashboard/google-visibility/analytics/AnalyticsFilters'
import BusinessProfileHeader from '@/components/dashboard/google-visibility/business-profile/BusinessProfileHeader'
import BusinessProfileSetupPanel from '@/components/dashboard/google-visibility/business-profile/BusinessProfileSetupPanel'
import ChangeLocationModal from '@/components/dashboard/google-visibility/business-profile/ChangeLocationModal'
import BusinessSummaryCard from '@/components/dashboard/google-visibility/business-profile/BusinessSummaryCard'
import BusinessProfileTabs from '@/components/dashboard/google-visibility/business-profile/BusinessProfileTabs'
import { BpKpis, BpAttention, BpMonthly, BpCompleteness } from '@/components/dashboard/google-visibility/business-profile/BusinessProfileOverview'
import PerformanceKPIGrid from '@/components/dashboard/google-visibility/business-profile/PerformanceKPIGrid'
import PerformanceTrendsCard from '@/components/dashboard/google-visibility/business-profile/PerformanceTrendsCard'
import PhotosGalleryCard from '@/components/dashboard/google-visibility/business-profile/PhotosGalleryCard'
import CustomerActionsCard from '@/components/dashboard/google-visibility/business-profile/CustomerActionsCard'
import RecentActivityCard from '@/components/dashboard/google-visibility/business-profile/RecentActivityCard'
import BusinessProfileLoadingState from '@/components/dashboard/google-visibility/business-profile/BusinessProfileLoadingState'
import BusinessProfileEmptyState from '@/components/dashboard/google-visibility/business-profile/BusinessProfileEmptyState'
import ReviewsDrawer from '@/components/dashboard/google-visibility/ReviewsDrawer'

const RANGE_LABELS = { '7': 'the last 7 days', '30': 'the last 30 days', '90': 'the last 90 days', '365': 'the last 12 months' }

/**
 * Business Profile dashboard - real Google Business Profile data only.
 *
 * Data flow: status (connection/selection) -> details (profile fields) +
 * trends (day-by-day performance, also powers the KPI cards) + media
 * (photos). Everything is fetched via the React Query hooks in
 * hooks/useDashboardQueries.js, which call the existing/extended
 * businessProfileController endpoints - no new API client, no duplicated
 * fetch logic.
 *
 * Top Engagement Metrics, Business Health and AI Recommendations have all
 * been removed entirely (not just hidden/placeholdered) - review response
 * rate/time, photo views and local keyword rank aren't exposed by any
 * current Google Business Profile API, and Odito doesn't fabricate numbers
 * it can't back with real data.
 */
export default function BusinessProfilePage() {
  const { activeProjectId: projectId } = useProject()
  const [range, setRange] = useState('30')
  const [photoCategory, setPhotoCategory] = useState('')

  const statusQuery = useBusinessProfileStatus(projectId)
  const status = statusQuery.data?.data

  const connected = !!status?.connected
  const selected = connected && !!status?.serviceEnabled
  const isReconnect = status?.connectionStatus === 'expired' || status?.connectionStatus === 'revoked'

  // Single account/location picker state, shared by BOTH first-time
  // onboarding (!selected) and the "Change Location" modal on an
  // already-connected dashboard - one set of state/queries/mutations for
  // both entry points, not two. `changeLocationOpen` gates the second entry
  // point; the resolve-automatically-when-there's-only-one-option effect
  // below applies equally to both (nothing to duplicate).
  const [selectedAccountId, setSelectedAccountId] = useState(null)
  const [changeLocationOpen, setChangeLocationOpen] = useState(false)
  const [reviewsOpen, setReviewsOpen] = useState(false)

  const pickerActive = (connected && !selected) || changeLocationOpen

  const accountsQuery = useBusinessProfileAccounts(projectId, { enabled: pickerActive })
  const accounts = accountsQuery.data?.data || []

  useEffect(() => {
    if (!selectedAccountId && accounts.length === 1) {
      setSelectedAccountId(accounts[0].accountId)
    }
  }, [accounts, selectedAccountId])

  const locationsQuery = useBusinessProfileLocations(projectId, selectedAccountId, {
    enabled: pickerActive && !!selectedAccountId,
  })
  const locations = locationsQuery.data?.data || []

  const selectMutation = useSelectBusinessProfile(projectId)
  const syncMutation = useSyncBusinessProfile(projectId)

  function selectLocationAndSync(accountId, locationId) {
    selectMutation.mutate(
      { accountId, locationId },
      {
        onSuccess: () => {
          syncMutation.mutate()
          setChangeLocationOpen(false)
        },
      }
    )
  }

  // Choosing the location (even when there is only one) is the user's click: it starts the first sync, so opening the page never does.

  function handleOpenChangeLocation() {
    setSelectedAccountId(null)
    setChangeLocationOpen(true)
  }

  // Single derived "picker is busy" flag, reused by both the onboarding
  // panel and the Change Location modal - same three source queries either way.
  const pickerResolving = accountsQuery.isLoading || (!!selectedAccountId && locationsQuery.isLoading) || selectMutation.isPending

  const detailsQuery = useBusinessProfileDetails(projectId, { enabled: selected })
  const details = detailsQuery.data?.data

  const trendsQuery = useBusinessProfileTrends(projectId, range, { enabled: selected })
  const trendsNotSynced = trendsQuery.error?.code === 'NOT_SYNCED'
  const trends = trendsQuery.data?.data

  const mediaQuery = useBusinessProfileMedia(projectId, { page: 1, limit: 24, category: photoCategory }, { enabled: selected })
  const media = mediaQuery.data?.data

  // Same hook, same cache key (['brand-asset', projectId]), same endpoint
  // the Workspace Switcher already uses - if the switcher has already
  // loaded this project's brand asset, this resolves instantly from the
  // shared React Query cache with no new network request.
  const brandAssetQuery = useProjectBrandAsset(projectId, { enabled: selected })
  const brandAsset = brandAssetQuery.data?.data

  // Review figures (rating, count, how many have a reply) - the same endpoint the Reviews page reads; not requested until a location is set.
  const ratingQuery = useBusinessProfileRating(selected ? projectId : null)
  const rating = ratingQuery.data?.data?.available === false ? null : ratingQuery.data?.data

  // The month-by-month table needs ~5 months of days: the 12-month range of the same trends endpoint (shared with the page's range switch).
  const yearTrendsQuery = useBusinessProfileTrends(projectId, '365', { enabled: selected })
  const monthly = useMemo(() => monthlyRows(yearTrendsQuery.data?.data?.series), [yearTrendsQuery.data])

  const mediaTotal = photoCategory === '' && media?.available !== false
    ? (media?.totalMediaItemCount ?? media?.pagination?.total ?? null)
    : null
  const profileCompleteness = useMemo(() => completeness({ details, mediaTotal }), [details, mediaTotal])
  const awaiting = awaitingReply(ratingQuery.data?.data)

  const exportMonthly = useCallback(() => {
    if (!monthly.length) return
    downloadCsv(`business-profile-monthly-${new Date().toISOString().slice(0, 10)}.csv`, monthlyToCsv(monthly, csvCell))
  }, [monthly])

  const kpis = useMemo(() => buildKpisFromTrends(trends), [trends])
  const customerActions = useMemo(() => buildCustomerActionsFromTrends(trends), [trends])
  const recentActivity = useMemo(
    () => buildRecentActivityFromSyncTimestamps(details, status?.lastSyncAt),
    [details, status?.lastSyncAt]
  )

  // Initial connection/selection status still loading - whole page is a skeleton.
  if (statusQuery.isLoading) {
    return <div className="flex-1"><BusinessProfileLoadingState /></div>
  }

  if (statusQuery.isError) {
    return (
      <div className="flex-1 space-y-6">
        <BusinessProfileHeader connected={false} />
        <div className="max-w-md mx-auto mt-10 text-center text-sm text-muted-foreground">
          Couldn't load your Business Profile connection status. Please refresh the page.
        </div>
      </div>
    )
  }

  if (!connected) {
    return (
      <div className="flex-1 space-y-6">
        <BusinessProfileHeader connected={false} />
        <BusinessProfileEmptyState variant={isReconnect ? 'reconnect' : 'connect'} />
      </div>
    )
  }

  if (!selected) {
    return (
      <div className="flex-1 space-y-6">
        {/* No businessName yet -> header renders Connected badge only, no
            action buttons. Onboarding has no manual sync step - selection
            automatically chains into sync (selectLocationAndSync above). */}
        <BusinessProfileHeader connected={connected} />
        <BusinessProfileSetupPanel
          loading={pickerResolving}
          error={accountsQuery.error || locationsQuery.error || null}
          onRetry={() => accountsQuery.refetch()}
          accounts={accounts}
          selectedAccountId={selectedAccountId}
          onSelectAccount={setSelectedAccountId}
          locations={locations}
          onSelectLocation={(locationId) => selectLocationAndSync(selectedAccountId, locationId)}
          selecting={selectMutation.isPending}
        />
      </div>
    )
  }

  // Connected + selected, but the very first details fetch hasn't resolved yet.
  if (detailsQuery.isLoading && !details) {
    return <div className="flex-1"><BusinessProfileLoadingState /></div>
  }

  const actions = totalActions(trends?.totals)
  const reviewTotal = rating?.syncedReviewCount ?? rating?.totalReviewCount ?? details?.totalReviewCount
  const tabBadges = {
    overview: typeof actions === 'number' && actions > 0 ? `${actions.toLocaleString('en-US')} actions` : null,
    reviews: typeof reviewTotal === 'number' ? reviewTotal.toLocaleString('en-US') : null,
  }

  return (
    <div className="flex flex-1 flex-col gap-[18px] pb-10">
      <BusinessProfileHeader
        connected={connected}
        businessName={details?.businessName}
        category={details?.primaryCategory}
        currentLocation={details?.address}
        lastSyncedAt={status?.lastSyncAt}
        syncing={syncMutation.isPending}
        onSync={() => syncMutation.mutate()}
        mapsUrl={details?.mapsUri}
        onChangeLocation={handleOpenChangeLocation}
        onExport={exportMonthly}
        exportDisabled={monthly.length === 0}
      />

      <ChangeLocationModal
        open={changeLocationOpen}
        onOpenChange={setChangeLocationOpen}
        loading={pickerResolving}
        error={accountsQuery.error || locationsQuery.error || null}
        onRetry={() => accountsQuery.refetch()}
        accounts={accounts}
        selectedAccountId={selectedAccountId}
        onSelectAccount={setSelectedAccountId}
        locations={locations}
        onSelectLocation={(locationId) => selectLocationAndSync(selectedAccountId, locationId)}
        selecting={selectMutation.isPending}
        currentLocationId={status?.businessLocationId}
      />

      <BusinessProfileTabs current="overview" badges={tabBadges} />

      <AnalyticsFilters range={range} onRangeChange={setRange} />

      <BpKpis
        rating={rating?.averageRating ?? details?.averageRating}
        reviewCount={reviewTotal}
        totals={trends?.totals}
        series={trends?.series}
        loading={trendsQuery.isLoading}
      />

      <BpAttention awaiting={awaiting} />

      <BpMonthly rows={monthly} loading={yearTrendsQuery.isLoading} />

      <BpCompleteness items={profileCompleteness.items} percent={profileCompleteness.percent} />

      <p className="m-0 text-xs text-text-faint" data-testid="bp-footnote">
        Data from the Google Business Profile Performance API. The boxes cover {RANGE_LABELS[range]}; the change under each compares the second half of that range with the first half.
      </p>

      <BusinessSummaryCard details={details} brandAsset={brandAsset} onOpenReviews={() => setReviewsOpen(true)} />

      <ReviewsDrawer open={reviewsOpen} onOpenChange={setReviewsOpen} projectId={projectId} />

      {trendsNotSynced ? <p role="status" className="m-0 rounded-[12px] border border-info-border bg-info-surface px-4 py-3 text-[13px]" data-testid="bp-not-synced">No saved performance figures yet. Press <strong>Sync</strong> to collect them; after that, switching ranges reads the saved figures.</p> : null}
      <PerformanceKPIGrid kpis={kpis} />

      <PerformanceTrendsCard
        series={trends?.series || []}
        loading={trendsQuery.isLoading}
      />

      <PhotosGalleryCard
        data={media}
        loading={mediaQuery.isLoading}
        category={photoCategory}
        onCategoryChange={setPhotoCategory}
      />

      <CustomerActionsCard
        customerActions={customerActions}
        rangeLabel={RANGE_LABELS[range]}
        loading={trendsQuery.isLoading}
      />

      <RecentActivityCard activity={recentActivity} />
    </div>
  )
}
