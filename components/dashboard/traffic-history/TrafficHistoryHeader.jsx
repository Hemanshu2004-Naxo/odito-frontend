"use client"

import { useMemo } from "react"
import { usePageHeader } from "@/components/layout/page-header-context"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { formatDate } from "../referring-domains/format"
import { Skel } from "../domain-overview/SectionState"
import { RANGE_OPTIONS } from "./mapTrafficHistory"

const RANGE_CHOICES = RANGE_OPTIONS.map((n) => ({ value: n, label: `${n} months` }))

/**
 * Traffic's header (design reference "Rankings & traffic — Traffic"): "Dashboard / SEO / Rankings & traffic", the title and the
 * 6 / 12 / 24-month selector go to the shell header; the meta line — domain · market · when the data was fetched · the months
 * shown — stays at the top of the page. The selector only changes what is SHOWN for 6 and 12 months; asking for more than has
 * been loaded fetches once. The reference's Refresh is left out: SEO data is collected automatically.
 */
export default function TrafficHistoryHeader({ domain, market, updatedAt, selected, onSelect, loadingMore, shownFrom, shownTo }) {
  const header = useMemo(() => ({
    title: "Traffic",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Rankings & traffic", href: "/app/domain-overview" }],
    meta: loadingMore ? <span role="status" className="text-[12px]">Loading {selected} months of history…</span> : null,
    actions: (
      <span data-testid="th-range">
        <SegmentedControl label="Date range" options={RANGE_CHOICES} value={selected} onChange={onSelect} />
      </span>
    ),
  }), [selected, onSelect, loadingMore])
  usePageHeader(header)

  return (
    <p className="m-0 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-text-faint" data-testid="th-meta">
      <span className="sr-only">Domain: </span>
      <span data-testid="th-domain">{domain || "—"}</span>
      <span aria-hidden>·</span>
      <span data-testid="th-market">{market ? `Google ${market.location}, ${market.language}` : <Skel className="inline-block h-4 w-28 align-middle" />}</span>
      <span aria-hidden>·</span>
      <span data-testid="th-updated">
        {updatedAt ? <>estimated from rankings, updated {formatDate(updatedAt)}</> : <Skel className="inline-block h-4 w-40 align-middle" />}
      </span>
      {shownFrom && shownTo ? <><span aria-hidden>·</span><span data-testid="th-shown">Showing {shownFrom} – {shownTo}</span></> : null}
    </p>
  )
}
