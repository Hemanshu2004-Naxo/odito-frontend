import "@testing-library/jest-dom/vitest"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
vi.mock("@/services/seoScanService", () => ({ default: { status: vi.fn(), list: vi.fn() } }))

import { collectingFrom } from "./usePageCollecting"
import { CollectingContext, SectionBoundary, SectionError } from "@/components/dashboard/domain-overview/SectionState"

const page = { datasets: [{ id: "rank-overview" }, { id: "history" }] }
const scan = (status, ids = ["rank-overview"]) => ({ id: "s1", status, datasets: ids.map((id) => ({ id, status: "pending" })) })

describe("collectingFrom", () => {
  it("an active scan covering the page = collecting", () => {
    expect(collectingFrom(page, [scan("queued")])).toBe(true)
    expect(collectingFrom(page, [scan("running")])).toBe(true)
  })
  it("a finished scan, or one collecting only other pages, is not", () => {
    expect(collectingFrom(page, [scan("completed")])).toBe(false)
    expect(collectingFrom(page, [scan("running", ["backlinks-dataset-live"])])).toBe(false)
    expect(collectingFrom(page, [])).toBe(false)
    expect(collectingFrom(null, [scan("running")])).toBe(false)
  })
  it("before the scan list is read, the scan the page status answered with is used", () => {
    expect(collectingFrom({ ...page, scan: scan("queued") }, undefined)).toBe(true)
    expect(collectingFrom({ ...page, scan: null }, undefined)).toBe(false)
  })
  it("the scan list wins over the status once read (a scan that ended is not collecting)", () => {
    expect(collectingFrom({ ...page, scan: scan("running") }, [scan("completed")])).toBe(false)
  })
})

describe("a 'not collected yet' section while its data is being collected", () => {
  const notScanned = { status: "error", error: { message: "No saved results for this view yet.", code: "NOT_SCANNED" }, refetch: () => {} }

  it("says it is collecting, without a Retry button", () => {
    render(<CollectingContext.Provider value><SectionBoundary state={notScanned}>x</SectionBoundary></CollectingContext.Provider>)
    expect(screen.getByTestId("section-collecting")).toHaveTextContent("Collecting this data now")
    expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull()
  })

  it("not collecting: a plain 'not available' note — no error box, no Retry", () => {
    render(<SectionBoundary state={notScanned}>x</SectionBoundary>)
    expect(screen.getByTestId("section-not-available")).toHaveTextContent("Data is not available for this site yet.")
    expect(screen.queryByRole("alert")).toBeNull()
    expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull()
  })

  it("a real failure is still shown as a failure while collecting", () => {
    render(<CollectingContext.Provider value><SectionError message="The data service was unavailable." code="PROVIDER_UNAVAILABLE" onRetry={() => {}} /></CollectingContext.Provider>)
    expect(screen.getByRole("alert")).toHaveTextContent("unavailable")
  })
})
