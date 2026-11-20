"use client"

import { useMemo } from "react"
import { ChevronDown, Download } from "lucide-react"
import { usePageHeader } from "@/components/layout/page-header-context"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { formatDateTime } from "../referring-domains/format"
import { Skel } from "../domain-overview/SectionState"
import { formatExact } from "../domain-overview/format"
import { estimateExport } from "./exportCsv"

/**
 * Backlinks' header (design reference "Off-page — Backlinks"), rendered by the shell: "Dashboard / SEO / Off-page", the title, the note
 * "Every link pointing to <domain> · updated …" and Export. Export has two ways: the rows on screen (no request), or everything matching
 * the current tab and filters, fetched by the server in batches — which asks for confirmation (with the cost) first. Renders nothing itself.
 */
export default function BacklinksHeader({ domain, updatedAt, rowCount, total, exportDisabled, onExportPage, onExportAll }) {
  const plan = estimateExport(total)
  const header = useMemo(() => ({
    title: "Backlinks",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Off-page", href: "/app/backlinks/overview" }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="bl-meta">
        <span className="sr-only">Domain: </span>
        Every link pointing to <strong className="text-foreground" data-testid="bl-domain">{domain || "—"}</strong>
        {" · "}
        <span data-testid="bl-updated">{updatedAt ? <>updated {formatDateTime(updatedAt)}</> : <Skel className="inline-block h-3.5 w-36 align-middle" />}</span>
      </span>
    ),
    actions: (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" disabled={exportDisabled} data-testid="bl-export">
            <Download className="size-4" aria-hidden /> Export CSV <ChevronDown className="size-4 opacity-60" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          <DropdownMenuItem onSelect={onExportPage} disabled={!rowCount} data-testid="bl-export-page">
            <div>
              <div className="font-bold">Export current page</div>
              <div className="text-[12px] text-text-faint">{formatExact(rowCount)} backlinks on screen · no new request</div>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportAll} disabled={!plan.rows} data-testid="bl-export-all">
            <div>
              <div className="font-bold">Export with current filters</div>
              <div className="text-[12px] text-text-faint">
                {plan.capped ? `The first ${formatExact(plan.rows)} of ${formatExact(total)} · ` : plan.rows ? `${formatExact(plan.rows)} backlinks · ` : ""}you confirm the cost first
              </div>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }), [domain, updatedAt, rowCount, total, exportDisabled, plan.rows, plan.capped, onExportPage, onExportAll])
  usePageHeader(header)
  return null
}
