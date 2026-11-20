"use client"

import Link from "next/link"
import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { SectionError, Skel } from "../domain-overview/SectionState"
import { MISSING, formatCompact, formatExact, formatPercent1 } from "../domain-overview/format"

const compact = (v) => (v === null || v === undefined ? MISSING : formatCompact(v))
const exact = (v) => (v === null || v === undefined ? undefined : formatExact(v))
const Num = ({ v }) => <span title={exact(v)}>{compact(v)}</span>

/**
 * Six key-number boxes about the whole profile (design reference), from the Backlink Overview's own cached answer (the same query: no new
 * request). They describe the whole profile, not the table's tab or filters.
 */
export default function SummaryStrip({ summary }) {
  if (summary.status === "error") return <SectionError message={summary.error?.message} onRetry={summary.refetch} />
  if (summary.status === "loading" || !summary.data) {
    return (
      <div data-testid="rd-summary-skeleton" aria-hidden>
        <StatGrid label="Key numbers">{Array.from({ length: 6 }, (_, i) => <Skel key={i} className="h-[118px] rounded-stat" />)}</StatGrid>
      </div>
    )
  }
  const { totals: t, derived: d } = summary.data
  return (
    <div className="flex flex-col gap-2">
      <StatGrid label="Key numbers" className="[&>*]:min-w-0" testId="rd-summary">
        <StatBox testId="rd-sum-domains" label="Referring domains" value={<Num v={t.referringDomains} />} sub="Sites linking to you" accent="var(--ink)" />
        <StatBox testId="rd-sum-main" label="Referring main domains" value={<Num v={t.referringMainDomains} />} sub="Without subdomains" accent="var(--indigo)" />
        <StatBox testId="rd-sum-dofollow" label="Dofollow domains" value={d.dofollowDomainsPercent === null ? MISSING : formatPercent1(d.dofollowDomainsPercent)} sub="Of referring domains" accent="var(--good)" />
        <StatBox testId="rd-sum-ips" label="Referring IPs" value={<Num v={t.referringIps} />} sub="Different servers" accent="var(--accent-cyan)" />
        <StatBox testId="rd-sum-subnets" label="Referring subnets" value={<Num v={t.referringSubnets} />} sub="Different networks" accent="var(--teal)" />
        <StatBox testId="rd-sum-broken" label="Broken backlinks" value={<Num v={t.brokenBacklinks} />} valueClassName={(t.brokenBacklinks ?? 0) > 0 ? "text-poor-ink" : undefined} sub="Links to error pages" accent="var(--poor)" />
      </StatGrid>
      <p className="m-0 text-[12px] text-text-faint">
        The whole profile, from the <Link href="/app/backlinks/overview" className="text-indigo underline underline-offset-2">Backlink Overview</Link>.
      </p>
    </div>
  )
}
