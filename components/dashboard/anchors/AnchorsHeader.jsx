"use client"

import { useMemo } from "react"
import { Download, Settings2 } from "lucide-react"
import { usePageHeader } from "@/components/layout/page-header-context"
import { Button } from "@/components/ui/button"
import { formatDateTime } from "../referring-domains/format"
import { formatExact } from "../domain-overview/format"

/**
 * Anchors' header (design reference "Off-page — Anchors"), rendered by the shell: "Dashboard / SEO / Off-page", the title, what the page is about
 * ("The clickable words other sites use to link to you · 179 anchors", with the domain and when it was fetched underneath), Anchor settings
 * (the brand terms and target keywords the types are worked out from) and Export CSV (every anchor of the profile, no new request).
 * The reference's Refresh is left out: SEO data is collected automatically. Renders nothing itself.
 */
export default function AnchorsHeader({ domain, updatedAt, total, exportDisabled, onExport, onSettings }) {
  const header = useMemo(() => ({
    title: "Anchors",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Off-page", href: "/app/backlinks/overview" }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="an-meta">
        <span className="block" data-testid="an-about">
          The clickable words other sites use to link to you{typeof total === "number" ? ` · ${formatExact(total)} anchors` : ""}
        </span>
        <span className="block">
          <span className="sr-only">Domain: </span><strong className="text-foreground" data-testid="an-domain">{domain || "—"}</strong>
          {updatedAt ? <span data-testid="an-updated"> · updated {formatDateTime(updatedAt)}</span> : null}
        </span>
      </span>
    ),
    actions: (
      <>
        <Button type="button" variant="outline" onClick={onSettings} data-testid="an-settings">
          <Settings2 className="size-4" aria-hidden /> Anchor settings
        </Button>
        <Button type="button" variant="outline" onClick={onExport} disabled={exportDisabled} data-testid="an-export">
          <Download className="size-4" aria-hidden /> Export CSV
        </Button>
      </>
    ),
  }), [domain, updatedAt, total, exportDisabled, onExport, onSettings])
  usePageHeader(header)
  return null
}
