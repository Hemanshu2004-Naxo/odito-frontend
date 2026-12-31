"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useProject } from '@/contexts/ProjectContext'
import {
  useSearchConsoleStatus,
  useSearchConsoleSites,
  useSelectSearchConsoleSite,
  useSyncSearchConsole,
  useSearchConsoleData,
  useSearchConsoleTrends,
  useSearchConsoleBreakdown,
  useSearchConsoleSitemaps,
  useInspectSearchConsoleUrl,
  useProjectBrandAsset,
} from '@/hooks/useDashboardQueries'
import { buildKpisFromSeries } from '@/lib/searchConsoleTrends'
import { buildRecentActivityFromSyncTimestamps } from '@/lib/searchConsoleActivity'
import { formatSearchAppearanceLabel } from '@/lib/searchConsoleFormatters'
import { csvCell, downloadCsv } from '@/components/dashboard/referring-domains/exportCsv'

import AnalyticsFilters from '@/components/dashboard/google-visibility/analytics/AnalyticsFilters'
import SearchConsoleHeader from '@/components/dashboard/google-visibility/search-console/SearchConsoleHeader'
import SearchConsoleEmptyState from '@/components/dashboard/google-visibility/search-console/SearchConsoleEmptyState'
import SearchConsoleLoadingState from '@/components/dashboard/google-visibility/search-console/SearchConsoleLoadingState'
import SearchConsoleSetupPanel from '@/components/dashboard/google-visibility/search-console/SearchConsoleSetupPanel'
import ChangeSiteModal from '@/components/dashboard/google-visibility/search-console/ChangeSiteModal'
import PropertySummaryCard from '@/components/dashboard/google-visibility/search-console/PropertySummaryCard'
import { ScKpis, ScTrendChart, ScPerformanceTable } from '@/components/dashboard/google-visibility/search-console/SearchConsoleOverview'
import { RANGE_OPTIONS, buildTableRows, tableToCsv } from '@/components/dashboard/google-visibility/search-console/performanceView'
import DimensionBreakdownList from '@/components/dashboard/google-visibility/search-console/DimensionBreakdownList'
import SearchAppearanceEmptyState from '@/components/dashboard/google-visibility/search-console/SearchAppearanceEmptyState'
import PageIndexingSection from '@/components/dashboard/google-visibility/search-console/PageIndexingSection'
import SitemapsTable from '@/components/dashboard/google-visibility/search-console/SitemapsTable'
import UrlInspectionCard from '@/components/dashboard/google-visibility/search-console/UrlInspectionCard'
import RecentActivityCard from '@/components/dashboard/google-visibility/search-console/RecentActivityCard'

/**
 * Search Console dashboard - real Google Search Console data only.
 *
 * Data flow: status (connection/selection) -> data (page-level rows +
 * summary, `page` dimension) + trends (day-by-day series, `date` dimension,
 * also powers the KPI cards) + breakdown x4 (query/country/device/
 * searchAppearance dimensions) + sitemaps (Sitemaps API, live) + on-demand
 * URL inspection (URL Inspection API, live). All via the React Query hooks
 * in hooks/useDashboardQueries.js, calling searchConsoleController.
 *
 * Phase 1 scope is intentionally limited to what Google's Search Analytics,
 * Sitemaps and URL Inspection APIs actually expose. Google has no API for
 * the Page indexing report, so "Why pages aren't indexed"
 * (PageIndexingSection) is built from single URL inspections that a
 * background job makes after the owner starts a scan.
 */
export default function SearchConsolePage() {
  const { activeProjectId: projectId } = useProject()
  const [range, setRange] = useState('30')
  const [metric, setMetric] = useState('clicks')
  const [tab, setTab] = useState('queries')
  const [changeSiteOpen, setChangeSiteOpen] = useState(false)

  const statusQuery = useSearchConsoleStatus(projectId)
  const status = statusQuery.data?.data

  const connected = !!status?.connected
  const selected = connected && !!status?.service_enabled

  // Single site-picker state, shared by BOTH first-time onboarding
  // (!selected) and the "Change Property" modal on an already-connected
  // dashboard - one set of state/queries/mutations for both entry points.
  const pickerActive = (connected && !selected) || changeSiteOpen

  const sitesQuery = useSearchConsoleSites(projectId, { enabled: pickerActive })
  const sites = sitesQuery.data?.data || []

  const selectMutation = useSelectSearchConsoleSite(projectId)
  const syncMutation = useSyncSearchConsole(projectId)

  function selectSiteAndSync(siteUrl) {
    selectMutation.mutate(siteUrl, {
      onSuccess: () => {
        syncMutation.mutate()
        setChangeSiteOpen(false)
      },
    })
  }

  // Choosing the site (even when there is only one) is the user's click: it starts the first sync, so opening the page never does.

  const pickerResolving = sitesQuery.isLoading || selectMutation.isPending

  const dataQuery = useSearchConsoleData(projectId, {}, { enabled: selected })
  const data = dataQuery.data?.data

  const trendsQuery = useSearchConsoleTrends(projectId, range, { enabled: selected })
  const trendsSeries = trendsQuery.data?.data?.series || []

  const queriesQuery = useSearchConsoleBreakdown(projectId, 'query', { enabled: selected })
  const countryQuery = useSearchConsoleBreakdown(projectId, 'country', { enabled: selected })
  const deviceQuery = useSearchConsoleBreakdown(projectId, 'device', { enabled: selected })
  const appearanceQuery = useSearchConsoleBreakdown(projectId, 'searchAppearance', { enabled: selected })
  const sitemapsQuery = useSearchConsoleSitemaps(projectId, { enabled: selected })
  const inspectMutation = useInspectSearchConsoleUrl(projectId)

  // Same centralized Brand Asset resolver Analytics/Business Profile use for
  // their property icon - one cache entry per project, shared across all
  // three Google Visibility pages (see hooks/useDashboardQueries.js).
  const brandAssetQuery = useProjectBrandAsset(projectId, { enabled: selected })
  const brandAsset = brandAssetQuery.data?.data

  const kpis = useMemo(() => buildKpisFromSeries(trendsSeries), [trendsSeries])
  const recentActivity = useMemo(() => buildRecentActivityFromSyncTimestamps(status), [status])

  const tableRows = useMemo(() => buildTableRows(tab, {
    queries: queriesQuery.data?.data?.rows,
    pages: data?.rows,
    countries: countryQuery.data?.data?.rows,
    devices: deviceQuery.data?.data?.rows,
  }), [tab, queriesQuery.data, data, countryQuery.data, deviceQuery.data])
  const tabLoading = (tab === 'queries' && queriesQuery.isLoading)
    || (tab === 'pages' && dataQuery.isLoading)
    || (tab === 'countries' && countryQuery.isLoading)
    || (tab === 'devices' && deviceQuery.isLoading)

  // "Export CSV": the rows of the table that is showing, built here from data already on screen - no request.
  const exportRows = useCallback(() => {
    if (!tableRows.length) return
    downloadCsv(`search-console-${tab}-${new Date().toISOString().slice(0, 10)}.csv`, tableToCsv(tab, tableRows, csvCell))
  }, [tab, tableRows])
  const rangeLabel = `Last ${RANGE_OPTIONS.find((o) => o.value === range)?.label.toLowerCase() || `${range} days`}`

  // Initial connection/selection status still loading - whole page is a skeleton.
  if (statusQuery.isLoading) {
    return <div className="flex-1"><SearchConsoleLoadingState /></div>
  }

  if (statusQuery.isError) {
    return (
      <div className="flex-1 space-y-6">
        <SearchConsoleHeader connected={false} />
        <div className="max-w-md mx-auto mt-10 text-center text-sm text-muted-foreground">
          Couldn't load your Search Console connection status. Please refresh the page.
        </div>
      </div>
    )
  }

  if (!connected) {
    return (
      <div className="flex-1 space-y-6">
        <SearchConsoleHeader connected={false} />
        <SearchConsoleEmptyState variant="connect" />
      </div>
    )
  }

  if (!selected) {
    return (
      <div className="flex-1 space-y-6">
        {/* No siteUrl yet -> header renders Connected badge only, no action buttons.
            Onboarding has no manual sync step - selection automatically chains
            into sync (selectSiteAndSync above). */}
        <SearchConsoleHeader connected={connected} />
        <SearchConsoleSetupPanel
          loading={pickerResolving}
          error={sitesQuery.isError}
          onRetry={() => sitesQuery.refetch()}
          sites={sites}
          onSelectSite={selectSiteAndSync}
          selecting={selectMutation.isPending}
        />
      </div>
    )
  }

  // Connected + selected, but the very first data fetch hasn't resolved yet.
  if (dataQuery.isLoading && !data) {
    return <div className="flex-1"><SearchConsoleLoadingState /></div>
  }

  return (
    <div className="flex flex-1 flex-col gap-[18px] pb-10">
      <SearchConsoleHeader
        connected={connected}
        siteUrl={status?.search_console_site_url}
        lastSyncedAt={status?.last_sync_at}
        syncing={syncMutation.isPending}
        rangeLabel={rangeLabel}
        exportDisabled={tableRows.length === 0}
        onSync={() => syncMutation.mutate()}
        onChangeSite={() => setChangeSiteOpen(true)}
        onExport={exportRows}
      />

      <ChangeSiteModal
        open={changeSiteOpen}
        onOpenChange={setChangeSiteOpen}
        loading={pickerResolving}
        error={sitesQuery.isError}
        onRetry={() => sitesQuery.refetch()}
        sites={sites}
        onSelectSite={selectSiteAndSync}
        selecting={selectMutation.isPending}
      />

      <AnalyticsFilters range={range} onRangeChange={setRange} />

      <ScKpis kpis={kpis} metric={metric} onPick={setMetric} />

      <ScTrendChart
        series={trendsSeries}
        metric={metric}
        range={range}
        loading={trendsQuery.isLoading}
      />

      <ScPerformanceTable tab={tab} onTab={setTab} rows={tableRows} loading={tabLoading} />

      <p className="m-0 text-xs text-text-faint" data-testid="sc-footnote">
        Data from the Google Search Console API. The change under each box compares the second half of the date range with the first half.
      </p>

      {/* A new property starts with its own list, page and search. */}
      <PageIndexingSection key={`${projectId}|${status?.search_console_site_url}`} projectId={projectId} />

      <PropertySummaryCard
        siteUrl={status?.search_console_site_url}
        googleEmail={status?.google_email}
        dataPoints={status?.data_points}
        latestDataDate={status?.latest_data_date}
        brandAsset={brandAsset}
      />

      <DimensionBreakdownList
        title="Search Appearance"
        subtitle="How your results appeared in Google Search"
        rows={appearanceQuery.data?.data?.rows || []}
        loading={appearanceQuery.isLoading}
        labelFormatter={formatSearchAppearanceLabel}
        emptyMessage={<SearchAppearanceEmptyState />}
      />

      <SitemapsTable sitemaps={sitemapsQuery.data?.data || []} loading={sitemapsQuery.isLoading} />

      <UrlInspectionCard
        onInspect={(url) => inspectMutation.mutate(url)}
        isPending={inspectMutation.isPending}
        result={inspectMutation.data?.data}
        error={inspectMutation.isError ? (inspectMutation.error?.message || 'Failed to inspect URL') : null}
      />

      <RecentActivityCard activity={recentActivity} />
    </div>
  )
}
