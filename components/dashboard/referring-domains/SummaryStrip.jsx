"use client"

import Link from "next/link"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { SectionError, Skel } from "../domain-overview/SectionState"
import { ReportDelta } from "../reporting/MetricDelta"
import { dofollowPercentOf } from "../reporting/backlinkValues"
import { MISSING, formatCompact, formatExact, formatPercent1 } from "../domain-overview/format"

const compact = (v) => (v === null || v === undefined ? MISSING : formatCompact(v))
const exact = (v) => (v === null || v === undefined ? undefined : formatExact(v))
const Num = ({ v }) => <span title={exact(v)}>{compact(v)}</span>

/**
 * Six key-number boxes about the whole profile (design reference), from the Backlink Overview's own cached answer (the same query: no new
 * request). They describe the whole profile, not the table's tab or filters. Each box opens its details: Referring domains / main
 * domains show the whole list, Dofollow domains and Broken backlinks apply that filter to the table (`onShow(kind)`, the pressed one is
 * tagged "Showing"), and IPs / subnets (no filter for them) open the Backlink overview, where the network spread is explained.
 */
export default function SummaryStrip({ summary, comparison, state, onShow }) {
  if (summary.status === "error") return <SectionError message={summary.error?.message} code={summary.error?.code} onRetry={summary.refetch} />
  if (summary.status === "loading" || !summary.data) {
    return (
      <div data-testid="rd-summary-skeleton" aria-hidden>
        <StatGrid label="Key numbers">{Array.from({ length: 6 }, (_, i) => <Skel key={i} className="h-[118px] rounded-stat" />)}</StatGrid>
      </div>
    )
  }
  const { totals: t, derived: d } = summary.data
  const delta = (key, current, over = {}) => <ReportDelta comparison={comparison} part="backlinks" current={current} testId={`rd-delta-${key}`} {...over} />
  const showing = (kind) => {
    if (!state) return false
    if (kind === "dofollow") return state.dofollow && state.tab === "all"
    if (kind === "broken") return state.hasBroken && state.tab === "all"
    return false
  }
  const act = (kind) => (onShow ? { onClick: () => onShow(kind), pressed: showing(kind), tag: showing(kind) ? "Showing" : undefined } : {})
  return (
    <div className="flex flex-col gap-2">
      <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId="rd-summary">
        <StatBox testId="rd-sum-domains" label="Referring domains" value={<Num v={t.referringDomains} />} delta={delta("domains", t.referringDomains, { field: "referring_domains" })} sub="Sites linking to you" accent="var(--ink)" {...act("all")} />
        <StatBox testId="rd-sum-main" label="Referring main domains" value={<Num v={t.referringMainDomains} />} delta={delta("main", t.referringMainDomains, { field: "referring_main_domains" })} sub="Without subdomains" accent="var(--indigo)" {...act("all")} />
        <StatBox testId="rd-sum-dofollow" label="Dofollow domains" value={d.dofollowDomainsPercent === null ? MISSING : formatPercent1(d.dofollowDomainsPercent)} delta={delta("dofollow", d.dofollowDomainsPercent, { read: dofollowPercentOf, digits: 1, suffix: " pts", percent: false })} sub="Of referring domains" accent="var(--good)" {...act("dofollow")} />
        <StatBox testId="rd-sum-ips" label="Referring IPs" value={<Num v={t.referringIps} />} delta={delta("ips", t.referringIps, { field: "referring_ips" })} sub="Different servers" accent="var(--accent-cyan)" href="/app/backlinks/overview" ariaLabel="Referring IPs: open the Backlink overview" />
        <StatBox testId="rd-sum-subnets" label="Referring subnets" value={<Num v={t.referringSubnets} />} delta={delta("subnets", t.referringSubnets, { field: "referring_subnets" })} sub="Different networks" accent="var(--teal)" href="/app/backlinks/overview" ariaLabel="Referring subnets: open the Backlink overview" />
        <StatBox testId="rd-sum-broken" label="Broken backlinks" value={<Num v={t.brokenBacklinks} />} delta={delta("broken", t.brokenBacklinks, { field: "broken_backlinks", good: "down" })} valueClassName={(t.brokenBacklinks ?? 0) > 0 ? "text-poor-ink" : undefined} sub="Links to error pages" accent="var(--poor)" {...act("broken")} />
      </StatGrid>
      <p className="m-0 text-[12px] text-text-faint">
        The whole profile, from the <Link href="/app/backlinks/overview" className="text-indigo underline underline-offset-2">Backlink Overview</Link>.
      </p>
    </div>
  )
}
