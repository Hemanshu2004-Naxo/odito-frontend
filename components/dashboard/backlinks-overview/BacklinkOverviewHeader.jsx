"use client"

import { useId, useMemo } from "react"
import { Download, Loader2 } from "lucide-react"
import { usePageHeader } from "@/components/layout/page-header-context"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Segmented } from "../traffic-history/DistributionChart"

export const STATUS_OPTIONS = [
  { value: "live", label: "Live" },
  { value: "lost", label: "Lost" },
  { value: "all", label: "All" },
]

/**
 * Backlink overview's header (design reference "Off-page — Backlink overview"): "Dashboard / SEO / Off-page", the title, the note on the
 * right ("Backlink profile since …") and Download PDF (the browser's print dialog, "Save as PDF") go to the shell header. When the
 * data was last updated, and Refresh, are in the report bar. On the page, the two controls: Live / Lost / All (backlinks_status_type)
 * and "Dofollow only" (backlinks_filters); a Lost view carries a banner, because every figure on the page then describes links that no longer exist.
 */
export default function BacklinkOverviewHeader({ domain, since, state, update, busy }) {
  const id = useId()
  const header = useMemo(() => ({
    title: "Backlink overview",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Off-page", href: "/app/backlinks/overview" }],
    meta: since ? (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint">
        <span className="block" data-testid="bo-since">Backlink profile {since.charAt(0).toLowerCase()}{since.slice(1)}</span>
      </span>
    ) : null,
    actions: (
      <Button type="button" variant="accent" onClick={() => window.print()} title="Opens your browser's print dialog: choose Save as PDF" className="print:hidden" data-testid="bo-pdf">
        <Download className="size-4" aria-hidden />Download PDF
      </Button>
    ),
  }), [since])
  usePageHeader(header)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 print:hidden" data-testid="bo-controls">
        <Segmented label="Which links to count" value={state.status} onChange={(status) => update({ status })} options={STATUS_OPTIONS} />
        <div className="flex items-center gap-2.5">
          <Switch id={`${id}-dofollow`} checked={state.dofollow} onCheckedChange={(dofollow) => update({ dofollow })} data-testid="bo-dofollow" />
          <label htmlFor={`${id}-dofollow`} className="cursor-pointer text-[13px] font-bold">Dofollow only</label>
        </div>
        <p className="m-0 text-[13px] text-text-faint" data-testid="bo-meta">
          <span className="sr-only">Domain: </span><strong className="text-foreground" data-testid="bo-domain">{domain || "—"}</strong>
        </p>
        {busy ? <span className="inline-flex items-center gap-1.5 text-[12px] text-text-faint" role="status"><Loader2 className="size-3.5 animate-spin" aria-hidden />Updating…</span> : null}
      </div>

      {state.status === "lost" ? (
        <p className="m-0 rounded-[12px] border border-fair-border bg-fair-surface-soft px-3 py-2 text-[13px] text-fair-ink" role="status" data-testid="bo-lost-banner">
          Showing links that were removed or no longer found.
        </p>
      ) : null}
    </div>
  )
}
