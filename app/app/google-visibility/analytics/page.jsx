"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useProject } from '@/contexts/ProjectContext'
import {
  useAnalyticsStatus,
  useAnalyticsProperties,
  useSelectAnalyticsProperty,
  useAnalyticsProperty,
  useAnalyticsTrends,
  useAnalyticsBreakdowns,
  useAnalyticsPages,
  useAnalyticsEvents,
  useAnalyticsConversions,
  useAnalyticsRealtime,
  useAnalyticsActivity,
  useSyncAnalytics,
  useProjectBrandAsset,
} from '@/hooks/useDashboardQueries'
import {
  CATEGORICAL_COLORS,
  formatPercent,
  formatDuration,
} from '@/lib/analyticsChartConfig'
import { buildAnalyticsKpisFromTrends } from '@/lib/analyticsTrends'
import { csvCell, downloadCsv } from '@/components/dashboard/referring-domains/exportCsv'
import {
  RANGE_PHRASE, actionRows, analyticsToCsv, channelRows, deviceRows, insightSentence, landingRows,
} from '@/components/dashboard/google-visibility/analytics/analyticsView'

import AnalyticsHeader from '@/components/dashboard/google-visibility/analytics/AnalyticsHeader'
import AnalyticsFilters from '@/components/dashboard/google-visibility/analytics/AnalyticsFilters'
import AnalyticsSetupPanel from '@/components/dashboard/google-visibility/analytics/AnalyticsSetupPanel'
import ChangePropertyModal from '@/components/dashboard/google-visibility/analytics/ChangePropertyModal'
import AnalyticsPropertyCard from '@/components/dashboard/google-visibility/analytics/AnalyticsPropertyCard'
import AnalyticsOverviewCards from '@/components/dashboard/google-visibility/analytics/AnalyticsOverviewCards'
import TrafficChartCard from '@/components/dashboard/google-visibility/analytics/TrafficChartCard'
import TrafficSourcesCard from '@/components/dashboard/google-visibility/analytics/TrafficSourcesCard'
import { AnKpis, AnInsight, AnChannels, AnDevices, AnActions, AnLandingPages } from '@/components/dashboard/google-visibility/analytics/AnalyticsOverview'
import AnalyticsStatRow from '@/components/dashboard/google-visibility/analytics/AnalyticsStatRow'
import TopCountriesCard from '@/components/dashboard/google-visibility/analytics/TopCountriesCard'
import BrowserOSCard from '@/components/dashboard/google-visibility/analytics/BrowserOSCard'
import RealtimeUsersCard from '@/components/dashboard/google-visibility/analytics/RealtimeUsersCard'
import EventsCard from '@/components/dashboard/google-visibility/analytics/EventsCard'
import RecentActivityCard from '@/components/dashboard/google-visibility/analytics/RecentActivityCard'
import AnalyticsLoadingState from '@/components/dashboard/google-visibility/analytics/AnalyticsLoadingState'
import AnalyticsEmptyState from '@/components/dashboard/google-visibility/analytics/AnalyticsEmptyState'
import AnalyticsErrorState from '@/components/dashboard/google-visibility/analytics/AnalyticsErrorState'

const RANGE_LABELS = { '7': 'the last 7 days', '30': 'the last 30 days', '90': 'the last 90 days', '365': 'the last 12 months' }

/**
 * Google Analytics dashboard - fully React Query-driven, no mock data.
 * Structural mirror of business-profile/page.jsx: same connect -> select ->
 * auto-sync -> dashboard flow, same loading/empty/dashboard branches. GA4
 * properties are a flat list (unlike Business Profile's account->location
 * hierarchy), so the picker/auto-select logic here is one level, not two.
 */
export default function GoogleAnalyticsPage() {
  const { activeProjectId: projectId } = useProject()
  const [range, setRange] = useState('30')

  const statusQuery = useAnalyticsStatus(projectId)
  const status = statusQuery.data?.data

  const connected = !!status?.connected
  const selected = connected && !!status?.serviceEnabled
  // The Analytics status endpoint (Phase 0, unchanged) only returns a
  // connected boolean, not the expired/revoked distinction Business
  // Profile's status endpoint separately looks up - so "Reconnect" copy
  // can't be shown here today. Documented as remaining technical debt
  // (Phase 4 report) rather than guessed at.
  const isReconnect = false

  // Single picker state, shared by BOTH first-time onboarding (!selected)
  // and the "Change Property" modal on an already-connected dashboard.
  const [changePropertyOpen, setChangePropertyOpen] = useState(false)
  const pickerActive = (connected && !selected) || changePropertyOpen

  const propertiesQuery = useAnalyticsProperties(projectId, { enabled: pickerActive })
  const properties = propertiesQuery.data?.data || []

  const selectMutation = useSelectAnalyticsProperty(projectId)
  const syncMutation = useSyncAnalytics(projectId)

  function selectPropertyAndSync(propertyId) {
    selectMutation.mutate(propertyId, {
      onSuccess: () => {
        syncMutation.mutate()
        setChangePropertyOpen(false)
      },
    })
  }

  // Choosing the property (even when there is only one) is the user's click: it starts the first sync, so opening the page never does.

  function handleOpenChangeProperty() {
    setChangePropertyOpen(true)
  }

  const pickerResolving = propertiesQuery.isLoading || selectMutation.isPending

  const propertyQuery = useAnalyticsProperty(projectId, { enabled: selected })
  const property = propertyQuery.data?.data

  const brandAssetQuery = useProjectBrandAsset(projectId, { enabled: selected })
  const brandAsset = brandAssetQuery.data?.data

  const trendsQuery = useAnalyticsTrends(projectId, range, { enabled: selected })
  const trends = trendsQuery.data?.data

  const breakdownsQuery = useAnalyticsBreakdowns(projectId, range, { enabled: selected })
  const breakdowns = breakdownsQuery.data?.data

  const pagesQuery = useAnalyticsPages(projectId, { limit: 10 }, { enabled: selected })

  const eventsQuery = useAnalyticsEvents(projectId, range, { enabled: selected })
  const events = eventsQuery.data?.data

  const conversionsQuery = useAnalyticsConversions(projectId, range, { enabled: selected })
  const conversions = conversionsQuery.data?.data

  const [realtimeOn, setRealtimeOn] = useState(false)
  const realtimeQuery = useAnalyticsRealtime(projectId, { enabled: selected && realtimeOn })
  const realtime = realtimeQuery.data?.data

  const activityQuery = useAnalyticsActivity(projectId, { enabled: selected })
  const activity = activityQuery.data?.data

  const rangeLabel = RANGE_LABELS[range]

  const kpis = useMemo(() => buildAnalyticsKpisFromTrends(trends), [trends])

  const trendSeriesConfig = useMemo(() => ([
    { key: 'users', label: 'Users', color: CATEGORICAL_COLORS[0] },
    { key: 'sessions', label: 'Sessions', color: CATEGORICAL_COLORS[1] },
    { key: 'views', label: 'Views', color: CATEGORICAL_COLORS[2] },
    { key: 'conversions', label: 'Conversions', color: CATEGORICAL_COLORS[3] },
  ]), [])

  // Sources/channels both derive from the same one Breakdown fetch's
  // `channels` rows (see TrafficSourcesCard/TopChannelsCard) - color is a
  // display concern assigned here (the backend intentionally returns none,
  // matching how the Trends chart's colors are also assigned here, not by
  // the API).
  const sources = useMemo(
    () => (breakdowns?.sources || []).map((s, i) => ({ ...s, color: CATEGORICAL_COLORS[i % CATEGORICAL_COLORS.length] })),
    [breakdowns]
  )
  const channelTable = useMemo(() => channelRows(breakdowns?.channels), [breakdowns])
  const deviceTable = useMemo(() => deviceRows(breakdowns?.devices), [breakdowns])
  const landingTable = useMemo(() => landingRows(pagesQuery.data?.data?.rows), [pagesQuery.data])
  const actionTable = useMemo(() => actionRows(conversions?.conversions), [conversions])
  const insight = useMemo(() => insightSentence(channelTable, deviceTable), [channelTable, deviceTable])
  const visitorsKpi = kpis.find((k) => k.key === 'users')

  // "Export CSV": the channel, device and landing-page tables on screen, built here - no request.
  const hasExportRows = channelTable.length + deviceTable.length + landingTable.length > 0
  const exportCsv = useCallback(() => {
    if (!hasExportRows) return
    downloadCsv(
      `analytics-${new Date().toISOString().slice(0, 10)}.csv`,
      analyticsToCsv({ channels: channelTable, devices: deviceTable, pages: landingTable }, csvCell),
    )
  }, [hasExportRows, channelTable, deviceTable, landingTable])

  const audienceStats = useMemo(() => {
    if (!trends?.totals) return []
    const { totals } = trends
    // GA4 has no direct "returning users" metric on this report - the
    // standard approximation (total users minus new users), labeled as
    // such rather than presented as a precise Google figure.
    const returning = Math.max(0, totals.users - totals.newUsers)
    const engagementRatePct = totals.sessions > 0 ? (totals.engagedSessions / totals.sessions) * 100 : 0

    return [
      { key: 'users', icon: 'users', color: 'blue', value: totals.users.toLocaleString(), label: 'Active users' },
      { key: 'newUsers', icon: 'userPlus', color: 'teal', value: totals.newUsers.toLocaleString(), label: 'New users' },
      { key: 'returning', icon: 'activity', color: 'violet', value: returning.toLocaleString(), label: 'Returning users (est.)' },
      { key: 'engagement', icon: 'click', color: 'amber', value: formatPercent(engagementRatePct), label: 'Engagement rate' },
      { key: 'duration', icon: 'clock', color: 'emerald', value: formatDuration(totals.avgEngagementTime), label: 'Avg. session duration' },
    ]
  }, [trends])

  if (statusQuery.isLoading) {
    return <div className="flex-1"><AnalyticsLoadingState /></div>
  }

  if (statusQuery.isError) {
    return (
      <div className="flex-1 space-y-6">
        <AnalyticsHeader connected={false} />
        <AnalyticsErrorState
          message="Couldn't load your Analytics connection status."
          onRetry={() => statusQuery.refetch()}
          retrying={statusQuery.isFetching}
        />
      </div>
    )
  }

  if (!connected) {
    return (
      <div className="flex-1 space-y-6">
        <AnalyticsHeader connected={false} />
        <AnalyticsEmptyState variant={isReconnect ? 'reconnect' : 'connect'} />
      </div>
    )
  }

  if (!selected) {
    return (
      <div className="flex-1 space-y-6">
        {/* No propertyName yet -> header renders Connected badge only, no
            action buttons. Onboarding has no manual sync step - selection
            automatically chains into sync (selectPropertyAndSync above). */}
        <AnalyticsHeader connected={connected} />
        <AnalyticsSetupPanel
          loading={pickerResolving}
          error={propertiesQuery.isError}
          onRetry={() => propertiesQuery.refetch()}
          properties={properties}
          onSelectProperty={selectPropertyAndSync}
          selecting={selectMutation.isPending}
        />
      </div>
    )
  }

  if (propertyQuery.isLoading && !property) {
    return <div className="flex-1"><AnalyticsLoadingState /></div>
  }

  return (
    <div className="flex flex-1 flex-col gap-[18px] pb-10">
      <AnalyticsHeader
        connected={connected}
        selected={selected}
        propertyName={property?.propertyName}
        lastSyncedAt={status?.lastSyncAt}
        syncing={syncMutation.isPending}
        rangeLabel={RANGE_PHRASE[range]}
        exportDisabled={!hasExportRows}
        onSync={() => syncMutation.mutate()}
        gaPropertyUrl={property?.propertyId ? `https://analytics.google.com/analytics/web/#/p${property.propertyId}` : undefined}
        onChangeProperty={handleOpenChangeProperty}
        onExport={exportCsv}
      />

      <ChangePropertyModal
        open={changePropertyOpen}
        onOpenChange={setChangePropertyOpen}
        loading={pickerResolving}
        error={propertiesQuery.isError}
        onRetry={() => propertiesQuery.refetch()}
        properties={properties}
        onSelectProperty={selectPropertyAndSync}
        selecting={selectMutation.isPending}
      />

      <AnalyticsFilters range={range} onRangeChange={setRange} />

      {trendsQuery.error?.code === 'NOT_SYNCED' ? (
        <p role="status" className="m-0 rounded-[12px] border border-info-border bg-info-surface px-4 py-3 text-[13px] text-foreground" data-testid="an-not-synced">
          No saved Analytics report for this range yet. Press <strong>Sync</strong> to collect every range; after that, switching ranges reads the saved reports.
        </p>
      ) : null}

      <AnKpis
        visitors={trends?.totals ? trends.totals.users : null}
        visitorsKpi={visitorsKpi}
        channels={channelTable}
        loading={trendsQuery.isLoading || breakdownsQuery.isLoading}
      />

      <AnInsight text={insight} />

      <AnChannels rows={channelTable} loading={breakdownsQuery.isLoading} />

      <div className="grid items-start gap-[18px]" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(420px, 100%), 1fr))' }}>
        <AnDevices rows={deviceTable} loading={breakdownsQuery.isLoading} />
        <AnActions rows={actionTable} loading={conversionsQuery.isLoading} />
      </div>

      <AnLandingPages rows={landingTable} loading={pagesQuery.isLoading} />

      <p className="m-0 text-xs text-text-faint" data-testid="an-footnote">
        Data from the Google Analytics Data API (GA4). Channels and landing pages cover {rangeLabel}; the change under Visitors compares the second half of the range with the first half.
      </p>

      <AnalyticsPropertyCard
        brandAsset={brandAsset}
        siteName={property?.propertyName}
        siteUrl={property?.websiteUrl}
        property={property}
      />

      <AnalyticsOverviewCards kpis={kpis} loading={trendsQuery.isLoading} />

      <TrafficChartCard data={trends?.series || []} seriesConfig={trendSeriesConfig} loading={trendsQuery.isLoading} />

      <TrafficSourcesCard sources={sources} rangeLabel={rangeLabel} loading={breakdownsQuery.isLoading} />

      <AnalyticsStatRow title="Audience" stats={audienceStats} loading={trendsQuery.isLoading} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TopCountriesCard countries={breakdowns?.countries || []} rangeLabel={rangeLabel} loading={breakdownsQuery.isLoading} />
        <BrowserOSCard browsers={breakdowns?.browsers || []} operatingSystems={breakdowns?.operatingSystems || []} loading={breakdownsQuery.isLoading} />
      </div>

      {!realtimeOn ? (
        <div className="flex flex-wrap items-center gap-3 rounded-section border border-line bg-card p-4 text-[13px] text-text-soft" data-testid="an-realtime-ask">
          <span>Realtime visitors are read live from Google Analytics when you ask.</span>
          <button type="button" onClick={() => setRealtimeOn(true)} className="rounded-control border border-line px-3 py-1.5 font-bold text-foreground hover:border-line-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" data-testid="an-realtime-check">Check now</button>
        </div>
      ) : <RealtimeUsersCard
        activeUsers={realtime?.activeUsers}
        topPages={realtime?.topPages || []}
        topCountries={realtime?.topCountries || []}
        deviceSplit={realtime?.deviceSplit || []}
        loading={realtimeQuery.isLoading}
      />}

      <EventsCard events={events?.events || []} rangeLabel={rangeLabel} loading={eventsQuery.isLoading} />

      <RecentActivityCard activity={activity?.activity || []} />
    </div>
  )
}
