import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import apiService from "@/lib/apiService"
import { ASK_MAX } from "@/lib/agent/agentView"
import { TOTALS_NOTE, indexingAskText, progressMessage, progressPollMs } from "@/lib/pageIndexing"
import PageIndexingSection from "./PageIndexingSection"

vi.mock("@/lib/apiService", () => {
  const names = ["getPageIndexingProgress", "getPageIndexingSummary", "getPageIndexingUrls", "startPageIndexingScan", "recheckPageIndexingUrl", "setPageIndexingFixed", "importPageIndexingExport", "downloadPageIndexingCsv"]
  return { default: Object.fromEntries(names.map((n) => [n, async () => ({})])) }
})

const ROW = {
  id: "1", url: "https://site.test/a/?x=1", reason: "noindex", label: "Excluded by 'noindex' tag", coverageState: "Excluded by ‘noindex’ tag", pageFetchState: "SUCCESSFUL", robotsTxtState: "ALLOWED",
  indexingState: "BLOCKED_BY_META_TAG", googleCanonical: null, userCanonical: null, lastCrawlTime: "2026-12-01T00:00:00.000Z", lastInspectedAt: "2026-12-29T00:00:00.000Z",
  referringUrls: ["https://site.test/"], lastError: null, recheckPending: false, fixedAt: null, fixState: null,
}
const trend = [{ day: "2026-12-29", pages: 200 }, { day: "2026-12-30", pages: 231 }]
const REASONS = [{ reason: "noindex", coverage: null, label: ROW.label, pages: 231, trend }, { reason: "not_found", coverage: null, label: "Not found (404)", pages: 177, trend }]
const progress = (over) => ({ data: { status: "completed", open: false, total: 500, done: 500, remaining: 0, quotaUsedToday: 12, quotaLimit: 1900, sources: [], recheckPending: false, ...over } })
const summary = (over) => ({ data: { reasons: REASONS, notIndexed: 408, indexed: 92, failedChecks: 0, lastUpdated: "2026-12-29T00:00:00.000Z", ...over } })
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PageIndexingSection projectId="p1" /></QueryClientProvider>)

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(apiService, "getPageIndexingProgress").mockResolvedValue(progress())
  vi.spyOn(apiService, "getPageIndexingSummary").mockResolvedValue(summary())
  vi.spyOn(apiService, "getPageIndexingUrls").mockResolvedValue({ data: [ROW], pagination: { page: 1, limit: 25, total: 1, pages: 1, hasNext: false } })
})

describe("PageIndexingSection", () => {
  it("shows the reasons with their pages, and the note about totals", async () => {
    show()
    const rows = await screen.findAllByTestId("pi-reason")
    expect(rows.map((r) => r.textContent)).toEqual([expect.stringContaining("231"), expect.stringContaining("177")])
    expect(screen.getByRole("heading", { name: "Why pages aren’t indexed" })).toBeTruthy()
    expect(screen.getByTestId("pi-note").textContent).toContain(TOTALS_NOTE)
    expect(screen.getAllByTestId("ok-sparkline")).toHaveLength(2)
  })

  it("opens a reason, re-checks a page and hands it to the agent", async () => {
    const recheck = vi.spyOn(apiService, "recheckPageIndexingUrl").mockResolvedValue({ data: ROW })
    show()
    fireEvent.click(await screen.findByRole("button", { name: ROW.label }))
    await screen.findByTestId("pi-page")
    expect(apiService.getPageIndexingUrls).toHaveBeenCalledWith("p1", { reason: "noindex", page: 1, limit: 25 })
    const href = screen.getByRole("link", { name: /Fix with AI/ }).getAttribute("href")
    expect(decodeURIComponent(href)).toContain("Page: https://site.test/a/?x=1")
    fireEvent.click(screen.getByRole("button", { name: "Re-check" }))
    await waitFor(() => expect(recheck).toHaveBeenCalledWith("p1", "1"))
    fireEvent.click(screen.getByRole("button", { name: "All reasons" }))
    expect(await screen.findAllByTestId("pi-reason")).toHaveLength(2)
  })

  it("marks a fixed page as waiting for Google", async () => {
    apiService.getPageIndexingUrls.mockResolvedValue({ data: [{ ...ROW, fixedAt: "2026-12-30T00:00:00.000Z", fixState: "waiting" }], pagination: { page: 1, limit: 25, total: 1, pages: 1 } })
    show()
    fireEvent.click(await screen.findByRole("button", { name: ROW.label }))
    expect(await screen.findByText("Waiting for Google to recrawl")).toBeTruthy()
  })

  it("has an empty state that starts a scan", async () => {
    apiService.getPageIndexingProgress.mockResolvedValue(progress({ status: "idle", total: 0, done: 0 }))
    apiService.getPageIndexingSummary.mockResolvedValue(summary({ reasons: [], lastUpdated: null }))
    const start = vi.spyOn(apiService, "startPageIndexingScan").mockResolvedValue({ data: { started: true } })
    show()
    expect((await screen.findByTestId("pi-empty")).textContent).toContain("No pages checked yet")
    await waitFor(() => expect(screen.getByRole("button", { name: "Start scan" }).disabled).toBe(false))
    fireEvent.click(screen.getByRole("button", { name: "Start scan" }))
    await waitFor(() => expect(start).toHaveBeenCalledWith("p1"))
  })

  it("shows progress, and Reconnect Google when access ended", async () => {
    apiService.getPageIndexingProgress.mockResolvedValue(progress({ status: "running", open: true, done: 125, remaining: 375 }))
    const { unmount } = show()
    expect((await screen.findByTestId("pi-progress")).textContent).toContain("125 of 500")
    unmount()
    apiService.getPageIndexingProgress.mockResolvedValue(progress({ status: "reconnect_google", open: true }))
    show()
    expect((await screen.findByRole("link", { name: "Reconnect Google" })).getAttribute("href")).toBe("/app/google-visibility")
  })

  it("says when the results cannot be loaded, and why an upload was refused", async () => {
    apiService.getPageIndexingSummary.mockRejectedValue(new Error("x"))
    vi.spyOn(apiService, "importPageIndexingExport").mockRejectedValue(new Error("No page addresses found in this file."))
    show()
    expect(await screen.findByText(/could not be loaded/)).toBeTruthy()
    fireEvent.change(screen.getByTestId("pi-file"), { target: { files: [new File(["x"], "a.csv")] } })
    expect(await screen.findByText("No page addresses found in this file.")).toBeTruthy()
  })
})

describe("pageIndexing helpers", () => {
  it("keeps the safety words in the agent message, however long the page address is", () => {
    const text = indexingAskText({ ...ROW, url: `https://site.test/${"a".repeat(3000)}`, googleCanonical: `https://site.test/${"b".repeat(900)}`, userCanonical: `https://site.test/${"c".repeat(900)}` })
    expect(text.length).toBeLessThanOrEqual(ASK_MAX)
    expect(text).toContain("Do not remove a noindex tag, edit robots.txt or create a redirect")
    expect(indexingAskText(ROW)).toContain("Indexing: BLOCKED_BY_META_TAG")
  })
  it("asks for progress only while something is happening", () => {
    expect(progressPollMs({ status: "running", open: true })).toBe(4000)
    expect(progressPollMs({ status: "waiting_quota", open: true })).toBe(60000)
    expect(progressPollMs({ status: "completed", open: false, recheckPending: true })).toBe(4000)
    expect(progressPollMs({ status: "completed", open: false })).toBe(false)
    expect(progressMessage({ status: "completed", open: false })).toBeNull()
  })
})
