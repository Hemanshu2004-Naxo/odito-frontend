"use client"

import { useMemo } from "react"
import { usePageHeader } from "@/components/layout/page-header-context"
import { Skel } from "../domain-overview/SectionState"

/**
 * Traffic's header (design reference "Rankings & traffic — Traffic"): "Dashboard / SEO / Rankings & traffic" and the title go to the shell
 * header; the meta line (domain · market · the dates shown) stays at the top of the page. The date range and "last updated" are in the
 * report bar, shared by every report.
 */
export default function TrafficHistoryHeader({ domain, market, shownFrom, shownTo }) {
  const header = useMemo(() => ({
    title: "Traffic",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Rankings & traffic", href: "/app/domain-overview" }],
  }), [])
  usePageHeader(header)

  return (
    <div className="m-0 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-text-faint" data-testid="th-meta">
      <span className="sr-only">Domain: </span>
      <span data-testid="th-domain">{domain || "—"}</span>
      <span aria-hidden>·</span>
      <span data-testid="th-market">{market ? `Google ${market.location}, ${market.language}` : <Skel className="inline-block h-4 w-28 align-middle" />}</span>
      <span aria-hidden>·</span>
      <span>estimated from rankings</span>
      {shownFrom && shownTo ? <><span aria-hidden>·</span><span data-testid="th-shown">Showing {shownFrom === shownTo ? shownTo : `${shownFrom} – ${shownTo}`}</span></> : null}
    </div>
  )
}
