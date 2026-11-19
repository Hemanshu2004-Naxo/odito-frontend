import { describe, it, expect, vi } from "vitest"

// site-header pulls in app contexts and hooks; getDefaultPageHeader only needs the sidebar config.
vi.mock("@/hooks/useExportPDF", () => ({ useExportPDF: () => ({}) }))
vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({}) }))
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({}) }))
vi.mock("@/components/dashboard/CreditLimitDialog", () => ({ CreditLimitDialog: () => null }))

import { getDefaultPageHeader } from "./site-header"

describe("getDefaultPageHeader: title + breadcrumb from the sidebar labels", () => {
  it("Dashboard has no breadcrumb", () => {
    expect(getDefaultPageHeader("/app/dashboard")).toEqual({ title: "Dashboard", breadcrumb: [] })
  })

  it("an SEO page: Dashboard / SEO / <group>, group linking to its first page", () => {
    const h = getDefaultPageHeader("/app/traffic-history")
    expect(h.title).toBe("Traffic")
    expect(h.breadcrumb).toEqual([
      { label: "Dashboard", href: "/app/dashboard" },
      { label: "SEO" },
      { label: "Rankings & traffic", href: "/app/domain-overview" },
    ])
  })

  it("a sub-page uses the sub-page label (Business Profile › Reviews)", () => {
    const h = getDefaultPageHeader("/app/google-visibility/business-profile/reviews")
    expect(h.title).toBe("Reviews")
    expect(h.breadcrumb.map((c) => c.label)).toEqual(["Dashboard", "SEO", "Google data"])
  })

  it("a detail route falls back to its nearest listed parent", () => {
    expect(getDefaultPageHeader("/app/google-ai-overview/questions/abc123").title).toBe("Questions")
  })

  it("a page outside the SEO groups has no 'SEO' crumb", () => {
    const h = getDefaultPageHeader("/app/history-logs")
    expect(h.title).toBe("Optimization Center")
    expect(h.breadcrumb.map((c) => c.label)).toEqual(["Dashboard", "History"])
  })

  it("an unlisted route uses the fallback title", () => {
    expect(getDefaultPageHeader("/app/settings/subscription")).toEqual({ title: "Subscription", breadcrumb: [] })
  })
})
