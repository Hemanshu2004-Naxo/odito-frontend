"use client"

import { useMemo } from "react"
import { ChevronDown, Download, FileText } from "lucide-react"
import { usePageHeader } from "@/components/layout/page-header-context"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { formatDateTime } from "./format"
import { Skel } from "../domain-overview/SectionState"
import { formatExact } from "../domain-overview/format"
import { estimateExport } from "../backlinks/exportCsv"

/**
 * Linking sites' header (design reference "Off-page — Linking sites"), rendered by the shell: "Dashboard / SEO / Off-page", the title, the note
 * "Websites that link to you · N sites · updated …", Export CSV (the rows on screen, no request — or everything matching the current filters,
 * fetched by the server in batches, which asks for confirmation with the cost first) and "Export disavow file". The reference's "Add all toxic
 * sites" button is not built (the table has its own bulk "Disavow selected"). Renders nothing itself.
 */
export default function ReferringDomainsHeader({
  domain, updatedAt, rowCount, total, exportPageDisabled, exportAllDisabled, disavowCount, onExportPage, onExportAll, onExportDisavow,
}) {
  const plan = estimateExport(total)
  const header = useMemo(() => ({
    title: "Referring domains",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Off-page", href: "/app/backlinks/overview" }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="rd-meta">
        <span className="sr-only">Domain: </span>
        Websites that link to <strong className="text-foreground" data-testid="rd-domain">{domain || "—"}</strong>
        {" · "}
        <span data-testid="rd-updated">{updatedAt ? <>updated {formatDateTime(updatedAt)}</> : <Skel className="inline-block h-3.5 w-36 align-middle" />}</span>
      </span>
    ),
    actions: (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" data-testid="rd-export">
              <Download className="size-4" aria-hidden /> Export CSV <ChevronDown className="size-4 opacity-60" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuItem onSelect={onExportPage} disabled={exportPageDisabled} data-testid="rd-export-page">
              <div>
                <div className="font-bold">Export current page</div>
                <div className="text-[12px] text-text-faint">{formatExact(rowCount)} domains on screen · no new request</div>
              </div>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onExportAll} disabled={exportAllDisabled || !plan.rows} data-testid="rd-export-all">
              <div>
                <div className="font-bold">Export with current filters</div>
                <div className="text-[12px] text-text-faint">
                  {plan.capped ? `The first ${formatExact(plan.rows)} of ${formatExact(total)} · ` : plan.rows ? `${formatExact(plan.rows)} domains · ` : ""}you confirm the cost first
                </div>
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button type="button" variant="outline" onClick={onExportDisavow} disabled={disavowCount === 0} title={disavowCount === 0 ? "Your disavow list is empty" : undefined} data-testid="rd-export-disavow">
          <FileText className="size-4" aria-hidden /> Export disavow file
        </Button>
      </>
    ),
  }), [domain, updatedAt, rowCount, total, exportPageDisabled, exportAllDisabled, disavowCount, plan.rows, plan.capped, onExportPage, onExportAll, onExportDisavow])
  usePageHeader(header)
  return null
}
