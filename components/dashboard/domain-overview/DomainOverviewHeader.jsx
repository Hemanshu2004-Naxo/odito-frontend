"use client"

import { useCallback, useMemo, useRef } from "react"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePageHeader } from "@/components/layout/page-header-context"
import { formatDateTime } from "../referring-domains/format"
import { Skel } from "./SectionState"

// Reference header chips: 12px, 6px × 10px, round, #F1F2F7.
const PILL = "inline-flex items-center rounded-full bg-track px-2.5 py-1.5 text-[12px]"

/**
 * Domain Overview's page header, sent to the shell header (design reference "Rankings & traffic — Domain overview"):
 * "Dashboard / SEO / Rankings & traffic", the title, then the domain, market ("Google India · English"), when the data
 * was fetched, and Export (a CSV of what the page shows). `updatedAt` is the newest fetch; its title lists each section.
 * Renders nothing itself.
 *
 * The reference also has a Refresh button; SEO data is collected automatically (see useAutoCollect), so there is none.
 */
export default function DomainOverviewHeader({ domain, market, updatedAt, updatedDetail, onExport, canExport }) {
  const marketLabel = market ? `Google ${market.location} · ${market.language}` : null
  const updatedLabel = updatedAt ? `Updated ${formatDateTime(updatedAt)}` : null
  // The parent builds a new export callback every render; read the latest one so the header config stays stable.
  const exportRef = useRef(onExport)
  exportRef.current = onExport
  const handleExport = useCallback(() => exportRef.current?.(), [])

  const header = useMemo(() => ({
    title: "Domain overview",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Rankings & traffic" }],
    meta: (
      <span className="flex flex-wrap gap-1.5" data-testid="do-meta">
        <span className={`${PILL} font-bold text-foreground`}>
          <span className="sr-only">Domain: </span>
          <span data-testid="do-domain">{domain || "—"}</span>
        </span>
        <span className={`${PILL} text-foreground`} data-testid="do-market">
          {marketLabel ?? <Skel className="inline-block h-3.5 w-28 align-middle" />}
        </span>
        <span className={`${PILL} text-text-soft`} data-testid="do-updated" title={updatedDetail || undefined}>
          {updatedLabel ?? <Skel className="inline-block h-3.5 w-32 align-middle" />}
        </span>
      </span>
    ),
    actions: (
      <Button type="button" size="lg" onClick={handleExport} disabled={!canExport} data-testid="do-export">
        <Download aria-hidden="true" />Export
      </Button>
    ),
  }), [domain, marketLabel, updatedLabel, updatedDetail, handleExport, canExport])
  usePageHeader(header)
  return null
}
