"use client"

import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { SectionError, Skel } from "../domain-overview/SectionState"
import { MISSING, formatCompact, formatExact, formatPercent1 } from "../domain-overview/format"
import { ReportDelta } from "../reporting/MetricDelta"
import { dofollowPercentOf, workingOf } from "../reporting/backlinkValues"

/**
 * The key-number boxes (design reference "Backlinks"; its 30-day new / lost box is on the Backlink overview), from the Backlink Overview's own cached response (no call of its own): All backlinks,
 * Linking sites, Working (the ones that are not broken), Broken and Dofollow. Every box is a button that apply the matching tab or filter below; the pressed one is bordered and tagged "Showing".
 * Note the list has one row per linking PAGE, and a page can hold several links, so its total (referring pages) is lower than "Backlinks".
 */
export default function SummaryStrip({ summary, state, update, comparison }) {
  if (summary.status === "loading") {
    return <div data-testid="bl-summary"><StatGrid label="Key numbers">{Array.from({ length: 5 }, (_, i) => <Skel key={i} className="h-[118px] rounded-stat" />)}</StatGrid></div>
  }
  if (summary.status === "error") return <SectionError message={summary.error?.message} code={summary.error?.code} onRetry={summary.refetch} />
  const s = summary.data
  const t = s.totals
  const d = s.derived
  const broken = t.brokenBacklinks
  const working = typeof t.backlinks === "number" && typeof broken === "number" ? Math.max(0, t.backlinks - broken) : null
  const allPressed = state.tab === "all" && state.group === "all" && state.follow === "all"
  const delta = (key, current, over = {}) => <ReportDelta comparison={comparison} part="backlinks" current={current} testId={`bl-delta-${key}`} {...over} />
  const num = (v) => <span title={formatExact(v)}>{formatCompact(v)}</span>
  return (
    <div className="flex flex-col gap-2" data-testid="bl-summary">
      <StatGrid label="Key numbers" className="[&>*]:min-w-0">
        <StatBox testId="bl-sum-total" label="All backlinks" value={num(t.backlinks)} delta={delta("total", t.backlinks, { field: "backlinks" })} sub={t.referringPages !== null ? `${formatExact(t.referringPages)} linking pages` : "Show all"} accent="var(--ink)" pressed={allPressed} tag={allPressed ? "Showing" : undefined} onClick={() => update({ tab: "all", group: "all", follow: "all" })} />
        <StatBox testId="bl-sum-domains" label="Linking sites" value={num(t.referringDomains)} delta={delta("domains", t.referringDomains, { field: "referring_domains" })} sub="One link per site" accent="var(--indigo)" pressed={state.group === "domain" && state.tab === "all"} tag={state.group === "domain" && state.tab === "all" ? "Showing" : undefined} onClick={() => update({ tab: "all", group: "domain" })} />
        <StatBox testId="bl-sum-working" label="Working" value={working === null ? MISSING : num(working)} delta={delta("working", working, { read: workingOf })} sub="Pass value to you" accent="var(--good)" valueClassName="text-good-ink-strong" pressed={state.tab === "working"} tag={state.tab === "working" ? "Showing" : undefined} onClick={() => update({ tab: "working" })} />
        <StatBox testId="bl-sum-broken" label="Broken" value={num(broken)} delta={delta("broken", broken, { field: "broken_backlinks", good: "down" })} sub="Point to error pages" accent="var(--poor)" valueClassName={(broken ?? 0) > 0 ? "text-poor-ink" : undefined} pressed={state.tab === "broken"} tag={state.tab === "broken" ? "Showing" : undefined} onClick={() => update({ tab: "broken" })} />
        <StatBox testId="bl-sum-dofollow" label="Dofollow" value={d.dofollowDomainsPercent === null ? MISSING : formatPercent1(d.dofollowDomainsPercent)} delta={delta("dofollow", d.dofollowDomainsPercent, { read: dofollowPercentOf, digits: 1, suffix: " pts", percent: false })} sub="Of linking sites" accent="var(--blue)" pressed={state.follow === "dofollow" && state.tab === "all"} tag={state.follow === "dofollow" && state.tab === "all" ? "Showing" : undefined} onClick={() => update({ tab: "all", follow: "dofollow" })} />
      </StatGrid>
      {t.referringPages !== null ? <p className="m-0 text-[12px] text-text-faint" data-testid="bl-summary-note">The list has one row per linking page ({formatExact(t.referringPages)}); a page can hold several links, which is why it is shorter than the total above.</p> : null}
    </div>
  )
}
