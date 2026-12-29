import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

const h = vi.hoisted(() => ({ summary: vi.fn() }))
vi.mock("@/hooks/useGoogleAioVisibility", () => ({ useGoogleAioSummary: (...a) => h.summary(...a) }))

import AiOverviewSection, { runLine } from "./AiOverviewSection"

const OVERVIEW = {
  runId: "r1", status: "completed", completedAt: "2026-11-12T11:59:00Z", questionSetVersion: 4, partial: false,
  location: { name: "Parel,Maharashtra,India", device: "desktop" },
  questionsPlanned: 5, questionsAnswered: 5, questionsFailed: 0, questionsSkipped: 0, questionsCancelled: 0,
  aiOverview: { rate: 0.6, count: 3, denominator: 5 },
  brandMention: { rate: 1, count: 3, denominator: 3 },
  websiteCitation: { rate: 0.3333, count: 1, denominator: 3 },
  uniqueCitedPages: { count: 1, citationOccurrences: 1 },
}

beforeEach(() => h.summary.mockReset())
afterEach(cleanup)

describe("AiOverviewSection", () => {
  it("shows the five AI Visibility numbers from the last stored run, with a link to the page", () => {
    h.summary.mockReturnValue({ data: { data: { overview: OVERVIEW, active: null } }, isLoading: false, error: null })
    render(<AiOverviewSection projectId="p1" />)
    const boxes = screen.getByTestId("dash-aio-kpis")
    expect(boxes.textContent).toContain("AI Overviews shown")
    expect(boxes.textContent).toContain("3 of 5")
    expect(boxes.textContent).not.toMatch(/\d%/)
    expect(boxes.textContent).toContain("Names your business")
    expect(boxes.textContent).toContain("3 of 3")
    expect(boxes.textContent).toContain("1 of 3")
    expect(boxes.textContent).toContain("Unique cited pages")
    expect(boxes.textContent).toContain("5/5")
    expect(screen.getByTestId("dash-aio-kpis-pages").textContent).toContain("1 citations in total")
    expect(screen.getByRole("link", { name: "AI Visibility" }).getAttribute("href")).toBe("/app/google-ai-overview")
    expect(screen.getByText(/Questions v4/).textContent).toContain("Parel,Maharashtra,India · Desktop")
    expect(h.summary).toHaveBeenCalledWith("p1")
  })

  it("says only the searched questions are counted when a run was partial", () => {
    h.summary.mockReturnValue({ data: { data: { overview: { ...OVERVIEW, partial: true, questionsFailed: 1, questionsAnswered: 4 } } }, isLoading: false, error: null })
    render(<AiOverviewSection projectId="p1" />)
    expect(screen.getByTestId("dash-aio-partial").textContent).toContain("Only the searched questions are counted")
  })

  it("explains a project with no run yet instead of showing zeros", () => {
    h.summary.mockReturnValue({ data: { data: { overview: null, active: null } }, isLoading: false, error: null })
    render(<AiOverviewSection projectId="p1" />)
    expect(screen.queryByTestId("dash-aio-kpis")).toBeNull()
    expect(screen.getByText(/No Google AI Overview run yet/)).toBeTruthy()
    expect(screen.getByRole("link", { name: /Open AI Visibility/ }).getAttribute("href")).toBe("/app/google-ai-overview")
  })

  it("says a run is in progress when there is none finished yet", () => {
    h.summary.mockReturnValue({ data: { data: { overview: null, active: { status: "running" } } }, isLoading: false, error: null })
    render(<AiOverviewSection projectId="p1" />)
    expect(screen.getByText("A Google AI Overview run is in progress.")).toBeTruthy()
  })

  it("shows a loading block and a load error without breaking the Dashboard", () => {
    h.summary.mockReturnValue({ data: undefined, isLoading: true, error: null })
    const { unmount } = render(<AiOverviewSection projectId="p1" />)
    expect(screen.getByTestId("aio-card-loading")).toBeTruthy()
    unmount()
    h.summary.mockReturnValue({ data: undefined, isLoading: false, error: new Error("x") })
    render(<AiOverviewSection projectId="p1" />)
    expect(screen.getByText(/Could not load the AI Overview results/)).toBeTruthy()
  })
})

describe("runLine", () => {
  it("joins what is known and is empty when nothing is", () => {
    expect(runLine(OVERVIEW)).toContain("Questions v4")
    expect(runLine({ questionSetVersion: 2 })).toBe("Questions v2")
    expect(runLine(null)).toBe("")
  })
})
