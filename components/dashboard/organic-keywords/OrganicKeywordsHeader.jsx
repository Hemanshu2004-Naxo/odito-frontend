"use client"

import { useMemo } from "react"
import { usePageHeader } from "@/components/layout/page-header-context"
import { formatDate } from "../referring-domains/format"
import { Skel } from "../domain-overview/SectionState"
import ExportMenu from "./ExportMenu"

/**
 * All keywords' header (design reference "Rankings & traffic — All keywords"), rendered by the shell: "Dashboard / SEO / Rankings &
 * traffic", the title, a two-line note on the right ("Every keyword you rank for in Google <market>" / "Updated <date>") and Export CSV.
 * Renders nothing itself.
 */
export default function OrganicKeywordsHeader({ market, updatedAt, exportProps }) {
  const header = useMemo(() => ({
    title: "All keywords",
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, { label: "Rankings & traffic", href: "/app/domain-overview" }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="ok-meta">
        <span className="block" data-testid="ok-market">
          {market ? <>Every keyword you rank for in Google {market.location}</> : <Skel className="inline-block h-3.5 w-40 align-middle" />}
        </span>
        <span className="block" data-testid="ok-updated">
          {updatedAt ? <>Updated {formatDate(updatedAt)}</> : <Skel className="inline-block h-3.5 w-28 align-middle" />}
        </span>
      </span>
    ),
    actions: <ExportMenu {...exportProps} />,
  }), [market, updatedAt, exportProps])
  usePageHeader(header)
  return null
}
