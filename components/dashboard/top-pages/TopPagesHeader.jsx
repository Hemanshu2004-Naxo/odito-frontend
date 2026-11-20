"use client"

import { useMemo } from "react"
import { ChevronDown, Download } from "lucide-react"
import { usePageHeader } from "@/components/layout/page-header-context"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { formatDateTime } from "../referring-domains/format"
import { Skel } from "../domain-overview/SectionState"
import { formatExact } from "../domain-overview/format"
import { estimateExport } from "../backlinks/exportCsv"

/**
 * Top linked pages' header (design reference "Off-page — Top linked pages"), rendered by the shell: "Dashboard / SEO / Off-page", the title, the
 * note "Your pages that other sites link to · 84 pages" (with the domain and when it was updated underneath) and Export CSV (the rows on screen,
 * no request — or everything matching the current filters, fetched by the server in batches, which asks for confirmation with the cost first).
 * The reference's Refresh is left out: SEO data is collected automatically. Renders nothing itself.
 */
export default function TopPagesHeader({ domain, updatedAt, pageCount, rowCount, total, exportPageDisabled, exportAllDisabled, onExportPage, onExportAll }) {
  const plan = estimateExport(total)
  const header = useMemo(() => ({
    title: "Top linked pages",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Off-page", href: "/app/backlinks/overview" }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="tp-meta">
        <span className="block" data-testid="tp-about">Your pages that other sites link to{typeof pageCount === "number" ? ` · ${formatExact(pageCount)} pages` : ""}</span>
        <span className="block">
          <span className="sr-only">Domain: </span><strong className="text-foreground" data-testid="tp-domain">{domain || "—"}</strong>
          <span data-testid="tp-updated">{updatedAt ? <> · updated {formatDateTime(updatedAt)}</> : <Skel className="ml-2 inline-block h-3.5 w-36 align-middle" />}</span>
        </span>
      </span>
    ),
    actions: (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" data-testid="tp-export">
            <Download className="size-4" aria-hidden /> Export CSV <ChevronDown className="size-4 opacity-60" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          <DropdownMenuItem onSelect={onExportPage} disabled={exportPageDisabled} data-testid="tp-export-page">
            <div>
              <div className="font-bold">Export current page</div>
              <div className="text-[12px] text-text-faint">{formatExact(rowCount)} pages on screen · no new request</div>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportAll} disabled={exportAllDisabled || !plan.rows} data-testid="tp-export-all">
            <div>
              <div className="font-bold">Export with current filters</div>
              <div className="text-[12px] text-text-faint">
                {plan.capped ? `The first ${formatExact(plan.rows)} of ${formatExact(total)} · ` : plan.rows ? `${formatExact(plan.rows)} pages · ` : ""}you confirm the cost first
              </div>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }), [domain, updatedAt, pageCount, rowCount, total, exportPageDisabled, exportAllDisabled, plan.rows, plan.capped, onExportPage, onExportAll])
  usePageHeader(header)
  return null
}
