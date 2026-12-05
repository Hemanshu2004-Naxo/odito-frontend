"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"
import InfoHint from "../referring-domains/InfoHint"
import MetricDelta, { ReportDelta } from "../reporting/MetricDelta"
import { SectionError, Skel } from "./SectionState"
import { MISSING, formatCompact, formatExact, formatPercent1, formatUsdCompact, formatUsdExact } from "./format"
import { ORGANIC_KEYWORDS, TRAFFIC_HISTORY } from "./hubLinks"

export const BACKLINK_OVERVIEW_HREF = "/app/backlinks/overview"
export const TRAFFIC_HINT = "Estimated from rankings × CTR"
export const TRAFFIC_VALUE_HINT = "What it would cost to buy this much organic traffic through paid search (estimated)."
export const DOMAIN_RANK_HINT = "DataForSEO's domain rank for this site on a 0–1000 scale."

function CardShell({ label, hint, href, linkLabel = "open the Referring Domains page", children, testId }) {
  const body = (
    <div className={cn("relative flex h-full min-w-0 flex-col gap-2 overflow-hidden rounded-stat border-2 border-line bg-card p-4", href && "transition-[box-shadow,transform] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-stat-hover motion-reduce:group-hover:translate-y-0")}>
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[5px] bg-ink" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[13px] font-bold text-text-soft">
          <span>{label}</span>
          {hint ? <InfoHint label={label} text={hint} /> : null}
        </div>
        {href ? <span aria-hidden="true" className="text-[14px] font-bold text-indigo">→</span> : null}
      </div>
      {children}
    </div>
  )
  if (!href) return <div data-testid={testId}>{body}</div>
  return (
    <Link href={href} className="group block rounded-stat focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" data-testid={testId} aria-label={`${label}: ${linkLabel}`}>
      {body}
    </Link>
  )
}

function Figure({ value, exact, suffix }) {
  return (
    <div className="flex items-baseline gap-1">
      <span className="text-[32px] leading-none font-extrabold tracking-[-0.03em] tabular-nums" title={exact || undefined} data-testid="do-kpi-figure">{value}</span>
      {suffix ? <span className="text-[13px] font-bold text-text-faint">{suffix}</span> : null}
    </div>
  )
}

const Caption = ({ children }) => <p className="m-0 mt-auto text-[12px] text-text-faint">{children}</p>
const FigureSkeleton = () => (
  <>
    <Skel className="h-8 w-20" />
    <Skel className="h-3.5 w-28" />
  </>
)

/** The body of one card, driven by the section its figure comes from. */
function Body({ state, noData, children }) {
  if (!state || state.status === "loading") return <FigureSkeleton />
  if (state.status === "error") return <SectionError className="p-3" message={state.error?.message} code={state.error?.code} onRetry={state.refetch} />
  if (noData) return <><Figure value={MISSING} /><Caption>No ranking data yet</Caption></>
  return children
}

/**
 * Six cards: the current saved figure and its change since the start of the selected range. Traffic / keywords / value come from the domain
 * metrics and are compared on the same baseline the chart starts from (`series`); rank, backlinks and linking sites come from the backlink
 * summary and are compared with its closest saved snapshot (`comparison`). Each card loads and fails on its own section; a missing baseline
 * says so. `vm` is the mapDomainOverview view model; `summary` is mapBacklinkSummary() of the backlinks section.
 */
export default function KpiCards({ vm, sections, summary, comparison, series, seriesLoading = false, seriesFailed = false }) {
  const { kpis } = vm
  const rank = sections.rankOverview
  const backlinks = sections.backlinks
  const noRanking = rank?.status === "success" && !vm.hasRankingData
  const broken = summary?.totals?.brokenBacklinks ?? null
  const brokenPct = summary?.derived?.brokenBacklinksPercent ?? null

  const organic = (field, current, testId, over = {}) => (
    <MetricDelta
      current={current}
      baseline={series.baseline?.organic?.[field]}
      baselineAt={series.baseline?.at}
      label={series.baseline?.label}
      range={comparison.range}
      loading={seriesLoading}
      failed={seriesFailed && !series.baseline}
      updating={comparison.isUpdating}
      testId={testId}
      {...over}
    />
  )

  return (
    <div className="space-y-2">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))" }} data-testid="do-kpis">
        <CardShell label="Organic traffic" hint={TRAFFIC_HINT} href={TRAFFIC_HISTORY} linkLabel="open Traffic History" testId="do-kpi-traffic">
          <Body state={rank} noData={noRanking}>
            <Figure value={formatCompact(kpis.traffic)} exact={formatExact(kpis.traffic)} suffix="/mo" />
            {organic("etv", kpis.traffic, "do-delta-traffic")}
            <Caption>Est. monthly visits from Google</Caption>
          </Body>
        </CardShell>

        <CardShell label="Organic keywords" href={ORGANIC_KEYWORDS} linkLabel="open Organic Keywords" testId="do-kpi-keywords">
          <Body state={rank} noData={noRanking}>
            <Figure value={formatCompact(kpis.keywords)} exact={formatExact(kpis.keywords)} />
            {organic("count", kpis.keywords, "do-delta-keywords")}
            <Caption>Keywords in Google top 100</Caption>
          </Body>
        </CardShell>

        <CardShell label="Traffic value" hint={TRAFFIC_VALUE_HINT} href={TRAFFIC_HISTORY} linkLabel="open Traffic History" testId="do-kpi-value">
          <Body state={rank} noData={noRanking}>
            <Figure value={formatUsdCompact(kpis.trafficValue)} exact={formatUsdExact(kpis.trafficValue)} suffix="/mo" />
            {organic("estimated_paid_traffic_cost", kpis.trafficValue, "do-delta-value", { prefix: "$" })}
            <Caption>What this traffic would cost as ads</Caption>
          </Body>
        </CardShell>

        <CardShell label="Domain rank" hint={DOMAIN_RANK_HINT} href={BACKLINK_OVERVIEW_HREF} linkLabel="open the Backlink Overview" testId="do-kpi-rank">
          <Body state={backlinks}>
            <Figure value={formatCompact(kpis.domainRank)} exact={formatExact(kpis.domainRank)} suffix={kpis.domainRank === null ? null : "/1000"} />
            <ReportDelta comparison={comparison} part="backlinks" field="rank" current={kpis.domainRank} percent={false} testId="do-delta-rank" />
            <Caption>Strength of your links</Caption>
          </Body>
        </CardShell>

        <CardShell label="Backlinks" href={BACKLINK_OVERVIEW_HREF} linkLabel="open the Backlink Overview" testId="do-kpi-backlinks">
          <Body state={backlinks}>
            <Figure value={formatCompact(kpis.backlinks)} exact={formatExact(kpis.backlinks)} />
            <ReportDelta comparison={comparison} part="backlinks" field="backlinks" current={kpis.backlinks} testId="do-delta-backlinks" />
            <Caption>
              {broken === null || broken === 0 ? "Total links to your site" : (
                <span data-testid="do-kpi-broken" className="font-bold text-poor-ink">{formatCompact(broken)} broken{brokenPct === null ? "" : ` (${formatPercent1(brokenPct)})`}</span>
              )}
            </Caption>
          </Body>
        </CardShell>

        <CardShell label="Linking sites" href="/app/referring-domains" testId="do-kpi-refdomains">
          <Body state={backlinks}>
            <Figure value={formatCompact(kpis.referringDomains)} exact={formatExact(kpis.referringDomains)} />
            <ReportDelta comparison={comparison} part="backlinks" field="referring_domains" current={kpis.referringDomains} testId="do-delta-refdomains" />
            <Caption>Different sites linking to you</Caption>
          </Body>
        </CardShell>
      </div>

      {vm.paid ? (
        <p className="m-0 text-[12px] text-text-faint" data-testid="do-paid">
          Paid search: <span className="tabular-nums" title={formatExact(vm.paid.traffic)}>{formatCompact(Math.round(vm.paid.traffic))}</span> est. monthly traffic
          {" · "}
          <span className="tabular-nums" title={formatExact(vm.paid.keywords)}>{formatCompact(vm.paid.keywords)}</span> paid keywords
        </p>
      ) : null}
    </div>
  )
}
