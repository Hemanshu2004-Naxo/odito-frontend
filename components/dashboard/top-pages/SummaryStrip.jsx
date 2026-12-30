"use client"

import { StatBox, StatGrid } from "@/components/ui/stat-box"
import { Skel } from "../domain-overview/SectionState"
import { MISSING, formatCompact, formatExact } from "../domain-overview/format"
import { ReportDelta } from "../reporting/MetricDelta"
import { PROFILE_SCOPE_LABEL } from "./constants"

const isNum = (v) => typeof v === "number" && Number.isFinite(v)
const show = (v) => (isNum(v) ? formatCompact(v) : MISSING)

/** Pages with links that are neither errors nor redirects. Null unless all three counts are known. */
export function workingPages(c) {
  if (!c || !isNum(c.pages) || !isNum(c.errors) || !isNum(c.redirects)) return null
  return Math.max(0, c.pages - c.errors - c.redirects)
}

/**
 * The five key-number boxes (design reference "Top linked pages"): Linked pages, Error pages, Redirected, Working and the wasted backlinks.
 * From three count-only requests (cached 7 days) and the Backlink Overview's own answer (no new request). WHOLE PROFILE: nothing the user
 * filters changes it. Linked pages / Error pages / Redirected / Working open the matching tab; the one open is bordered and tagged "Showing".
 */
export default function SummaryStrip({ counts, summary, tab, onOpenTab, comparison }) {
  const c = counts.data
  const broken = summary.data?.totals.brokenBacklinks ?? null
  if ((counts.status === "loading" || summary.status === "loading") && !c) {
    return <div aria-hidden data-testid="tp-summary-skeleton"><StatGrid label="Key numbers">{Array.from({ length: 5 }, (_, i) => <Skel key={i} className="h-[118px] rounded-stat" />)}</StatGrid></div>
  }
  const values = { all: c?.pages ?? null, errors: c?.errors ?? null, redirects: c?.redirects ?? null, working: workingPages(c) }
  const boxes = [
    { key: "all", tab: "all", label: "Linked pages", sub: "Your pages other sites link to", accent: "var(--ink)", delta: { field: "pages" } },
    { key: "errors", tab: "errors", label: "Error pages", sub: "4xx or 5xx · links wasted", accent: "var(--poor)", bad: true, delta: { field: "errors", good: "down" } },
    { key: "redirects", tab: "redirects", label: "Redirected", sub: "3xx · links still count", accent: "var(--fair)", delta: { field: "redirects", good: "down" } },
    { key: "working", tab: "ok", label: "Working", sub: "2xx OK", accent: "var(--good)", good: true, delta: { read: workingPages } },
  ]
  return (
    <div className="flex flex-col gap-2" data-testid="tp-summary">
      {counts.status === "error" && counts.error?.code !== "NOT_SCANNED" ? (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2 rounded-[12px] border border-poor-border bg-poor-surface-soft px-3 py-2 text-[13px] text-poor-ink">
          {counts.error?.message}
          <button type="button" onClick={counts.refetch} className="font-bold underline underline-offset-2">Retry</button>
        </p>
      ) : null}
      <StatGrid label="Key numbers" className="[&>*]:min-w-0">
        {boxes.map((b) => {
          const pressed = tab === b.tab
          return (
            <StatBox
              key={b.key}
              testId={`tp-sum-${b.key}`}
              label={b.label}
              value={<span title={isNum(values[b.key]) ? formatExact(values[b.key]) : undefined}>{show(values[b.key])}</span>}
              valueClassName={b.bad && (values.errors ?? 0) > 0 ? "text-poor-ink" : b.good ? "text-good-ink-strong" : undefined}
              delta={<ReportDelta comparison={comparison} part="tp-counts" current={values[b.key]} testId={`tp-delta-${b.key}`} {...b.delta} />}
              sub={b.sub}
              accent={b.accent}
              pressed={pressed}
              tag={pressed ? "Showing" : undefined}
              onClick={() => onOpenTab(b.tab)}
            />
          )
        })}
        <StatBox
          testId="tp-sum-broken"
          label="Wasted backlinks"
          value={<span title={isNum(broken) ? formatExact(broken) : undefined}>{show(broken)}</span>}
          valueClassName={(broken ?? 0) > 0 ? "text-poor-ink" : undefined}
          delta={<ReportDelta comparison={comparison} part="backlinks" field="broken_backlinks" current={broken} good="down" testId="tp-delta-broken" />}
          sub="Point to error pages"
          accent="var(--poor)"
          onClick={() => onOpenTab("errors")}
        />
      </StatGrid>
      <p className="m-0 text-[12px] text-text-faint" data-testid="tp-summary-scope">{PROFILE_SCOPE_LABEL}</p>
    </div>
  )
}
