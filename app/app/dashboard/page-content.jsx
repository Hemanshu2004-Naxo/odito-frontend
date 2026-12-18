"use client"

import { useMemo, useState } from "react"
import { FileText, Search, Wrench, Accessibility, Gauge, TrendingUp, BarChart3, MapPin, Eye, MessageSquare, Sparkles, Globe } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { useProject } from "@/contexts/ProjectContext"
import {
  useProjectOverview, useIssueCounts, useAuditHistory, useOnPageIssues,
  useAEOHub, useAISOHub, useGEOHub,
  useSearchConsoleStatus, useSearchConsoleData, useSearchConsoleBreakdown, useSearchConsoleTrends,
  useAnalyticsStatus, useAnalyticsTrends, useAnalyticsBreakdowns,
  useBusinessProfileStatus, useBusinessProfileTrends, useBusinessProfileRating, useBusinessProfileReviewAnalytics,
  usePageSpeedData,
} from "@/hooks/useDashboardQueries"
import { useKeywords } from "@/hooks/useKeywordQueries"
import { useAuditTrigger } from "@/hooks/useAuditTrigger"
import { useDomainOverview } from "@/hooks/useDomainOverview"
import { useDomainHub } from "@/hooks/useDomainHub"
import { useReportComparison } from "@/hooks/useReportComparison"
import { buildOrganicSeries } from "@/lib/reporting/organicSeries"
import { partsOf } from "@/lib/reporting/reportParts"
import MetricDelta from "@/components/dashboard/reporting/MetricDelta"
import { mapDomainOverview } from "@/components/dashboard/domain-overview/mapDomainOverview"
import { mapBacklinkSummary } from "@/components/dashboard/backlinks-overview/mapBacklinkSummary"
import { domainFromUrl } from "@/components/dashboard/domain-overview/format"
import { formatMetricValue, metricValue } from "@/lib/pagespeed/metrics"
import { usePageHeader } from "@/components/layout/page-header-context"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { scoreTone } from "@/lib/score-tone"
import { KeyHighlights, AreaSummary, AiSearchCards, AiReadSite } from "@/components/dashboard/home/TopSections"
import { CardRow, KeywordPositionsCard, ReviewsCard, GscTopCard, GbpActionsCard, GbpViewsCard, SpeedCard, DevicesCard, AllTrafficCard } from "@/components/dashboard/home/GoogleSections"
import { VisibilitySection } from "@/components/dashboard/home/VisibilitySection"
import AiOverviewSection from "@/components/dashboard/home/AiOverviewSection"
import AiVisibilitySummary from "@/components/dashboard/home/AiVisibilitySummary"
import { HeroCard, StartHere, WeeklyVideo } from "@/components/dashboard/home/BottomSections"
import { DashCard } from "@/components/dashboard/home/parts"
import {
  formatCompact, formatInt, halfOverHalf, isNum, longDate, mapAiBots, scoreOf, shortDate, startHereItems,
  sumKey, topChannels, deviceShares, trackedKeywordRows, weeklyBuckets,
} from "@/components/dashboard/home/homeData"
import { buildIssueRows, severityStats } from "@/components/dashboard/issues/onPageModel"
import SEOSummaryPanel from "@/components/dashboard/overview/SEOSummaryPanel"
import AuditTimeline from "@/components/dashboard/overview/AuditTimeline"

// The Analytics / Business Profile / Search Console endpoints take 7, 30 or 90 days.
const RANGES = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
]

// The Dashboard's 7 / 30 / 90 days, as the reports' saved-data ranges (one comparison rule everywhere).
const REPORT_RANGE = { 7: "7d", 30: "30d", 90: "90d" }
const DO_PARTS = partsOf("domain-overview")

const AXIS_POINTS = 5
function axisFrom(series) {
  if (!Array.isArray(series) || series.length === 0) return []
  return Array.from({ length: AXIS_POINTS }, (_, i) => shortDate(series[Math.round((i / (AXIS_POINTS - 1)) * (series.length - 1))]?.date))
}

/**
 * Dashboard (design reference "Dashboard — Overview"), on the project's real data.
 *
 * Reads only: every hook here reads what the backend already stores. The
 * Domain Overview sections are database-first reads (SEO_DB_FIRST_READS
 * default), so opening the Dashboard never buys DataForSEO data; the Google
 * sources are only read when that service is connected AND selected (this page
 * never selects a property or starts a sync, unlike their own pages).
 */
export default function DashboardPageContent() {
  const { user } = useAuth()
  const { activeProject } = useProject()
  const projectId = activeProject?._id
  const [range, setRange] = useState("30")
  const rangeLabel = `last ${range} days`

  const { isVerifying, verifyError, startQuickRecheck } = useAuditTrigger(projectId)

  // ── audit / scores ──
  const overviewQ = useProjectOverview(projectId)
  const issueCountsQ = useIssueCounts(projectId)
  const historyQ = useAuditHistory(projectId)
  const overview = overviewQ.data?.data ?? null
  const project = overview?.project ?? null
  const seoHealth = project ? Math.round(project.website_score || 0) : null
  const aiVisibility = isNum(overview?.ai_visibility?.score) ? Math.round(overview.ai_visibility.score) : null
  const performance = isNum(overview?.performance?.summary?.performanceScore) ? overview.performance.summary.performanceScore : null
  const technical = isNum(overview?.technical?.summary?.healthScore) ? overview.technical.summary.healthScore : null
  const pagesCrawled = project ? (project.pages_crawled ?? null) : null
  const latestRun = (historyQ.data?.data ?? [])[0] ?? null

  // Issue counts keep the three explicit states of the previous Dashboard: live, cached (stale) or unavailable — never a silent 0.
  const issueCounts = issueCountsQ.data?.data || null
  // The On-Page area card counts like the On-Page page (onPageModel.severityStats: one per issue type per page, Accessibility
  // excluded), NOT like the whole-site total above (one stored row per issue instance, every category: one row per image for
  // missing alt text, plus Accessibility). Same project, same audit, two units: the card must match the page it opens.
  const onPageQ = useOnPageIssues(projectId)
  const onPageStats = useMemo(() => {
    const issues = onPageQ.data?.data?.issues
    return Array.isArray(issues) ? severityStats(buildIssueRows(issues)) : null
  }, [onPageQ.data])
  let totalIssuesState = "loading"
  let totalIssues = null
  if (issueCounts?.totalIssues != null) { totalIssuesState = "live"; totalIssues = issueCounts.totalIssues }
  else if (issueCountsQ.isError) {
    if (project?.total_issues != null) { totalIssuesState = "stale"; totalIssues = project.total_issues } else totalIssuesState = "error"
  }

  // ── AI search ──
  const aeo = useAEOHub(projectId).data?.data ?? null
  const aiso = useAISOHub(projectId).data?.data ?? null
  const geo = useGEOHub(projectId).data?.data ?? null
  const bots = aiso?.bots ? mapAiBots(aiso.bots) : null
  const geoScore = scoreOf(geo?.hero?.geo_score ?? geo?.geo_score)
  const aiCards = [
    // overview.ai_visibility.score is ai_projects.overall_score = the plain average of the AISO, AEO and GEO hub scores
    // (python_workers ai_v2/aggregation/project_aggregator.py), so those are its parts — not SEO health / Performance / Technical.
    { name: "AI Visibility", desc: "Average of AEO, AISO and GEO", href: "/app/google-ai-overview", score: aiVisibility,
      subs: [{ label: "AEO", value: scoreOf(aeo?.aeo_score) }, { label: "AISO", value: scoreOf(aiso?.hero?.aiso) }, { label: "GEO", value: scoreOf(geo?.hero?.geo_score ?? geo?.geo_score) }] },
    { name: "AEO", desc: "Ready to be the answer", href: "/app/aeo-hub", score: scoreOf(aeo?.aeo_score),
      subs: [{ label: "Answer readiness", value: scoreOf(aeo?.cards?.answer_readiness) }, { label: "Question coverage", value: scoreOf(aeo?.cards?.question_coverage) }, { label: "FAQ & voice", value: scoreOf(aeo?.cards?.faq_coverage) }] },
    { name: "AISO", desc: "Readable by AI systems", href: "/app/aiso", score: scoreOf(aiso?.hero?.aiso),
      subs: [{ label: "Crawlability", value: scoreOf(aiso?.hero?.crawlability) }, { label: "Citability", value: scoreOf(aiso?.hero?.citability) }, { label: "Authority", value: scoreOf(aiso?.hero?.authority) }] },
    { name: "GEO", desc: "Known as a real business", href: "/app/geo-hub", score: geoScore,
      subs: [{ label: "Entity authority", value: scoreOf(geo?.hero?.cards?.entity_authority) }, { label: "Knowledge graph", value: scoreOf(geo?.hero?.cards?.knowledge_graph_score) }, { label: "Brand corroboration", value: scoreOf(geo?.hero?.cards?.brand_corroboration) }] },
  ]

  // ── Search Console (only when a site is selected; this page never selects one) ──
  const gscStatus = useSearchConsoleStatus(projectId).data?.data
  const gscOn = !!gscStatus?.connected && !!gscStatus?.service_enabled
  const gscPages = useSearchConsoleData(projectId, {}, { enabled: gscOn }).data?.data?.rows ?? []
  const gscQueries = useSearchConsoleBreakdown(projectId, "query", { enabled: gscOn }).data?.data?.rows ?? []
  const gscSeries = useSearchConsoleTrends(projectId, range, { enabled: gscOn }).data?.data?.series ?? []
  const clicks = gscOn ? sumKey(gscSeries, "clicks") : null
  const toRows = (rows, nameKey) => rows.slice(0, 5).map((r) => ({ name: r[nameKey], clicks: r.clicks ?? 0, impressions: r.impressions ?? 0, position: r.position ?? 0, ctr: r.ctr ?? 0 }))

  // ── Analytics ──
  const gaStatus = useAnalyticsStatus(projectId).data?.data
  const gaOn = !!gaStatus?.connected && !!gaStatus?.serviceEnabled
  const gaTrends = useAnalyticsTrends(projectId, range, { enabled: gaOn }).data?.data ?? null
  const gaBreakdowns = useAnalyticsBreakdowns(projectId, range, { enabled: gaOn }).data?.data ?? null
  const gaSeries = gaTrends?.series ?? []

  // ── Business Profile ──
  const gbpStatus = useBusinessProfileStatus(projectId).data?.data
  const gbpOn = !!gbpStatus?.connected && !!gbpStatus?.serviceEnabled
  const gbpTrends = useBusinessProfileTrends(projectId, range, { enabled: gbpOn }).data?.data ?? null
  const rating = useBusinessProfileRating(projectId).data?.data ?? null
  const reviewAnalytics = useBusinessProfileReviewAnalytics(projectId, { enabled: gbpOn }).data?.data ?? null
  const gbpSeries = gbpTrends?.series ?? []
  const gbpChanges = Object.fromEntries(["clicks", "directions", "calls", "search", "maps"].map((k) => [k, halfOverHalf(gbpSeries, k)]))
  const sentimentPeriod = reviewAnalytics?.sentiment?.period ?? null
  const reviewThemes = (reviewAnalytics?.themes?.items ?? []).slice(0, 5)
  const reviewsChange = reviewAnalytics?.comparison?.metrics?.totalReviews?.absoluteChange ?? reviewAnalytics?.comparison?.totalReviews?.absoluteChange ?? null
  const avgRating = isNum(rating?.averageRating) ? rating.averageRating : null
  const reviewsTotal = isNum(rating?.totalReviewCount) ? rating.totalReviewCount : null

  // ── PageSpeed ──
  const speed = usePageSpeedData(projectId).data
  const speedData = speed?.data || speed || null
  const mobileScore = isNum(speedData?.mobile?.performance_score) ? speedData.mobile.performance_score : null
  const mobileLcpValue = speedData?.mobile ? metricValue(speedData.mobile, "lcp") : null

  // ── tracked keywords ──
  const rankingData = useKeywords(projectId).data?.data?.[0] ?? null
  const kwRows = trackedKeywordRows(rankingData?.keywords)
  const kwRanked = (rankingData?.keywords ?? []).length
  const kwTop100 = kwRows.filter((r) => r.position !== null).length

  // ── Domain Overview (DataForSEO, stored data only) ──
  const { sections, competitorSettings } = useDomainOverview(projectId)
  const vm = mapDomainOverview(sections)
  const firstLoaded = Object.values(sections).find((s) => s.data)?.data
  const domain = firstLoaded?.target ?? domainFromUrl(activeProject?.main_url) ?? null
  const hub = useDomainHub(projectId, { target: domain, sections, vm, competitorSettings })
  const backlinkSummary = useMemo(() => mapBacklinkSummary(sections.backlinks?.data?.result), [sections.backlinks?.data])
  const dfsFetched = Object.values(sections).map((s) => Date.parse(s.data?.fetchedAt)).filter(Number.isFinite)
  const dfsUpdated = dfsFetched.length ? longDate(new Date(Math.max(...dfsFetched)).toISOString()) : null
  const dfsLoading = Object.values(sections).some((s) => s.status === "loading")
  const market = firstLoaded?.market ? `Google ${firstLoaded.market.location} · ${firstLoaded.market.language}` : null

  // Organic traffic and keywords compared like the reports: with the closest saved figures at or before the start of the selected range
  // (a 90-day range without one falls back to the monthly history). Saved data only.
  const comparison = useReportComparison(projectId, DO_PARTS, REPORT_RANGE[range] ?? "30d")
  const rankPart = comparison.part("rank-overview")
  const rankData = sections.rankOverview?.data
  const historyItems = sections.history?.data?.result?.items
  const series = useMemo(() => buildOrganicSeries({
    range: comparison.range,
    comparison: rankPart,
    history: historyItems ?? null,
    current: { capturedAt: rankData?.fetchedAt ?? null, organic: rankData?.result?.organic ?? null },
  }), [comparison.range, rankPart, historyItems, rankData])
  const seriesLoading = comparison.status === "loading" || (!rankPart?.baseline && comparison.range === "90d" && sections.history?.status === "loading")
  const organicDelta = (field, current, testId) => (
    <MetricDelta
      current={current}
      baseline={series.baseline?.organic?.[field]}
      baselineAt={series.baseline?.at}
      label={series.baseline?.label}
      range={comparison.range}
      loading={seriesLoading}
      failed={comparison.status === "error" && !series.baseline}
      updating={comparison.isUpdating}
      testId={testId}
    />
  )

  // ── page header (reference: "Dashboard" + "Audit #1 · Oct 21, 2026 · 20 pages crawled" + date range) ──
  const auditDate = longDate(latestRun?.completedAt ?? project?.last_scraped_at)
  const subtitle = [latestRun?.auditNumber ? `Audit #${latestRun.auditNumber}` : null, auditDate, isNum(pagesCrawled) ? `${pagesCrawled} pages crawled` : null].filter(Boolean).join(" · ")
  // Quick recheck also sits above the Google reviews card (Key highlights heading row): the free recheck, no recrawl credit.
  const recheckDisabled = isVerifying || !projectId || activeProject?.crawl_status === "running"
  const header = useMemo(() => ({
    title: "Dashboard",
    size: "dashboard",
    breadcrumb: null,
    subtitle: subtitle || null,
    actions: <SegmentedControl label="Date range" value={range} onChange={setRange} options={RANGES} />,
  }), [subtitle, range])
  usePageHeader(header)

  // ── the 12 area cards ──
  const pill = (score) => (isNum(score) ? String(Math.round(score)) : null)
  const areas = [
    { name: "On-Page", href: "/app/onpage", icon: FileText, score: seoHealth, metric: pill(seoHealth), text: onPageStats ? `${formatInt(onPageStats.all.issues)} On-Page issue${onPageStats.all.issues === 1 ? "" : "s"}${onPageStats.high.issues ? `, ${formatInt(onPageStats.high.issues)} high priority` : ""}.` : "Open the On-Page report for page-level issues." },
    { name: "Technical", href: "/app/technicalchecks", icon: Wrench, score: technical, metric: pill(technical), text: "Indexing, HTTPS, sitemap, canonicals and security headers." },
    { name: "Accessibility", href: "/app/accessibility", icon: Accessibility, score: null, metric: null, text: "Keyboard, focus and contrast checks for every page." },
    { name: "Performance", href: "/app/pagespeed", icon: Gauge, score: mobileScore ?? performance, metric: pill(mobileScore ?? performance), text: mobileLcpValue !== null ? `Mobile shows the main content in ${formatMetricValue("lcp", mobileLcpValue)}.` : "Lighthouse scores for mobile and desktop." },
    // "3/3" read like a score; it is "how many of the keywords you track rank in Google's top 100" (the Keywords page's
    // "3 of 30" is slots used of the plan's 30). Say it in words.
    { name: "Keyword Ranking", href: "/app/keywords", icon: TrendingUp, score: null, metric: kwRanked ? `${kwRanked} tracked` : null, text: kwRanked ? `${kwTop100} of the ${kwRanked} keyword${kwRanked === 1 ? "" : "s"} you track ${kwTop100 === 1 ? "ranks" : "rank"} in Google's top 100.` : "Track your service keywords to see progress." },
    { name: "Search Console", href: "/app/google-visibility/search-console", icon: Search, score: null, metric: gscOn ? formatCompact(clicks) : null, text: gscOn ? `${formatInt(clicks)} clicks from Google in the ${rangeLabel}.` : "Not connected." },
    { name: "Google Analytics", href: "/app/google-visibility/analytics", icon: BarChart3, score: null, metric: gaOn ? formatCompact(gaTrends?.totals?.sessions ?? null) : null, text: gaOn ? `${formatInt(gaTrends?.totals?.sessions ?? null)} sessions in the ${rangeLabel}.` : "Not connected." },
    { name: "Google Business Profile", href: "/app/google-visibility/business-profile", icon: MapPin, score: null, metric: avgRating !== null ? `${avgRating.toFixed(1)}★` : null, text: reviewsTotal !== null ? `${formatInt(reviewsTotal)} Google reviews.` : gbpOn ? "Connected." : "Not connected." },
    { name: "AI Visibility", href: "/app/google-ai-overview", icon: Eye, score: aiVisibility, metric: pill(aiVisibility), text: "Average of the AEO, AISO and GEO scores." },
    { name: "AEO", href: "/app/aeo-hub", icon: MessageSquare, score: aiCards[1].score, metric: pill(aiCards[1].score), text: "Whether your pages give direct, quotable answers." },
    { name: "AISO", href: "/app/aiso", icon: Sparkles, score: aiCards[2].score, metric: pill(aiCards[2].score), text: bots && bots.known ? `${bots.allowed} of ${bots.known} AI crawlers can read the site.` : "How readable the site is for AI systems." },
    { name: "GEO", href: "/app/geo-hub", icon: Globe, score: geoScore, metric: pill(geoScore), text: "Whether AI can confirm you as a real business." },
  ].map((a) => {
    // Unscored areas (counts, ratings) get no colour state: a count is not good or bad on its own.
    const tone = isNum(a.score) ? scoreTone(a.score) : null
    return { ...a, tone }
  })

  const loading = overviewQ.isLoading || issueCountsQ.isLoading
  if (loading) {
    return (
      <div className="flex flex-col gap-6 skeleton-fade-in" aria-busy="true" aria-label="Loading dashboard">
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(130px, 100%), 1fr))" }}>
          {[...Array(6)].map((_, i) => <div key={i} className="h-[118px] rounded-stat border-2 border-line bg-card skeleton-shimmer" />)}
        </div>
        <div className="h-64 rounded-feature border border-line bg-card skeleton-shimmer" />
      </div>
    )
  }

  const shares = deviceShares(gaBreakdowns?.devices)
  const gbpPeriod = gbpSeries.length ? `${shortDate(gbpSeries[0].date)} – ${shortDate(gbpSeries[gbpSeries.length - 1].date)}` : rangeLabel

  return (
    <div className="flex flex-col gap-6">
      <KeyHighlights rangeLabel={rangeLabel}
        recheck={{ onClick: startQuickRecheck, busy: isVerifying, error: verifyError, disabled: recheckDisabled }}
        top10={vm.positions.top10?.count ?? null} keywords={vm.kpis.keywords}
        traffic={vm.kpis.traffic} trafficDelta={organicDelta("etv", vm.kpis.traffic, "home-traffic-delta")}
        clicks={clicks} clicksChange={gscOn ? halfOverHalf(gscSeries, "clicks") : null}
        pagesCrawled={pagesCrawled} linkingSites={vm.kpis.referringDomains} last30={hub.last30?.data ?? null}
        rating={avgRating} reviews={reviewsTotal}
        rangeNote={!gscOn && !gaOn && !gbpOn ? "The 7 / 30 / 90 days range changes the Search Console, Analytics and Business Profile figures and the traffic change. None of them is connected yet, so these numbers stay the same; audit numbers always come from the latest audit." : null} />

      <AreaSummary areas={areas} generatedFrom={auditDate ? `From audit${latestRun?.auditNumber ? ` #${latestRun.auditNumber}` : ""} (${auditDate}) and your connected Google accounts.` : null} />

      <AiVisibilitySummary projectId={projectId} />

      <section aria-labelledby="ai-h" className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="ai-h" className="m-0 text-[20px]">AI search</h2>
          <span className="text-[13px] text-text-faint">How ready your site is to be found and quoted by AI assistants</span>
        </div>
        <AiSearchCards cards={aiCards} />
        <AiReadSite bots={bots} />
      </section>

      <AiOverviewSection projectId={projectId} />

      <CardRow>
        <KeywordPositionsCard rows={kwRows} />
        <ReviewsCard connected={gbpOn || reviewsTotal !== null} rating={avgRating} total={reviewsTotal} newInPeriod={reviewsChange} periodLabel="this period"
          sentiment={sentimentPeriod} themes={reviewThemes} />
      </CardRow>

      <CardRow min={420}>
        <GscTopCard title="Top 5 pages" column="Page" icon={FileText} connected={gscOn} rows={toRows(gscPages, "page_url")} />
        <GscTopCard title="Top 5 keywords" column="Query" icon={Search} connected={gscOn} rows={toRows(gscQueries, "dimension_value")} />
      </CardRow>

      <CardRow>
        <GbpActionsCard connected={gbpOn} weeks={weeklyBuckets(gbpSeries, ["clicks", "directions", "calls"])} totals={gbpTrends?.totals} changes={gbpChanges} periodLabel={gbpPeriod} />
        <GbpViewsCard connected={gbpOn} series={gbpSeries} totals={gbpTrends?.totals} changes={gbpChanges} periodLabel={gbpPeriod} axis={axisFrom(gbpSeries)} />
      </CardRow>

      <CardRow>
        <SpeedCard mobile={speedData?.mobile ?? null} desktop={speedData?.desktop ?? null} checkedAt={longDate(speedData?.mobile?.fetched_at ?? speedData?.desktop?.fetched_at ?? speedData?.updatedAt)} />
        <DevicesCard connected={gaOn} shares={shares} periodLabel={rangeLabel} mobileLcp={mobileLcpValue !== null ? formatMetricValue("lcp", mobileLcpValue) : null} />
      </CardRow>

      <AllTrafficCard connected={gaOn} channels={topChannels(gaBreakdowns?.channels)} daily={gaSeries.map((r) => r.sessions ?? 0)} axis={axisFrom(gaSeries)} periodLabel={rangeLabel} />

      <VisibilitySection domain={domain} market={market} updatedAt={dfsUpdated} vm={vm} trafficDelta={organicDelta("etv", vm.kpis.traffic, "vis-traffic-delta")} keywordsDelta={organicDelta("count", vm.kpis.keywords, "vis-keywords-delta")}
        issues={hub.issues} topPages={hub.topPages} summary={backlinkSummary} anchorMix={hub.anchorMix} last30={hub.last30?.data ?? null} loading={dfsLoading} />

      <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))" }}>
        <HeroCard firstName={user?.firstName ?? null} score={seoHealth}
          pillars={[{ label: "SEO health", score: seoHealth, href: "/app/onpage" }, { label: "AI search readiness", score: aiVisibility, href: "/app/aiso" }, { label: "Performance", score: performance, href: "/app/pagespeed" }, { label: "Technical health", score: technical, href: "/app/technicalchecks" }]}
          onRecheck={startQuickRecheck} rechecking={isVerifying} recheckError={verifyError}
          recheckDisabled={recheckDisabled} />
        <StartHere items={startHereItems({ fixFirst: hub.issues?.issues ?? [], mobileSpeed: mobileScore, bots, geo: geoScore })} totalIssues={totalIssues} />
      </div>

      <WeeklyVideo />

      {/* Kept from the previous Dashboard (not in the design reference): issue totals and the audit timeline. */}
      <DashCard title="Issues summary" subtitle="Every open issue from the latest audit">
        <SEOSummaryPanel pagesCrawled={pagesCrawled ?? 0} totalIssues={totalIssues} totalIssuesState={totalIssuesState}
          criticalIssues={issueCounts?.critical || 0} mediumIssues={issueCounts?.warnings || 0} infoIssues={issueCounts?.informational || 0} />
      </DashCard>
      <AuditTimeline />
    </div>
  )
}
