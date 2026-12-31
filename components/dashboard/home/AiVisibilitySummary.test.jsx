import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

const h = vi.hoisted(() => ({ summary: vi.fn(), runs: vi.fn() }))
vi.mock("@/hooks/useGoogleAioVisibility", () => ({
  useGoogleAioSummary: (...a) => h.summary(...a),
  useGoogleAioRuns: (...a) => h.runs(...a),
}))

import AiVisibilitySummary, { changeText, countChange, platformFigures, previousRun, rateChange, runLine } from "./AiVisibilitySummary"

const OVERVIEW = {
  runId: "r2", status: "completed",
  aiOverview: { rate: 0.6, count: 3, denominator: 5 },
  brandMention: { rate: 1, count: 3, denominator: 3 },
  uniqueCitedPages: { count: 1, citationOccurrences: 41 },
}
const RUNS = [
  { id: "r2", status: "completed", metrics: { aiOverview: { rate: 0.6 }, brandMention: { rate: 1 } } },
  { id: "r1", status: "completed", metrics: { aiOverview: { rate: 0.4 }, brandMention: { rate: 0.5 } } },
]

beforeEach(() => { h.summary.mockReset(); h.runs.mockReset() })
afterEach(cleanup)

describe("helpers", () => {
  it("finds the newest other finished run", () => {
    expect(previousRun(RUNS, "r2").id).toBe("r1")
    expect(previousRun([{ id: "r3", status: "failed", metrics: {} }, ...RUNS], "r2").id).toBe("r1")
    expect(previousRun(RUNS.slice(0, 1), "r2")).toBeNull()
    expect(previousRun(undefined, "r2")).toBeNull()
  })

  it("works the change in percentage points and words it", () => {
    expect(rateChange(0.6, 0.4)).toEqual({ points: 20, good: true })
    expect(rateChange(0.2, 0.5)).toEqual({ points: -30, good: false })
    expect(rateChange(0.5, 0.5)).toEqual({ points: 0, good: null })
    expect(rateChange(null, 0.5)).toBeNull()
    expect(rateChange(0.5, undefined)).toBeNull()
    expect(changeText({ points: 20 })).toBe("+20 pts")
    expect(changeText({ points: -30 })).toBe("−30 pts")
    expect(changeText({ points: 0 })).toBe("No change")
    expect(changeText(null)).toBeNull()
  })
})

describe("AiVisibilitySummary", () => {
  it("shows appearance as a count (never a percentage), citations, mentions, and Google AI Overview as the only platform", () => {
    h.summary.mockReturnValue({ data: { data: { overview: OVERVIEW } }, isLoading: false, error: null })
    h.runs.mockReturnValue({ data: { data: RUNS } })
    render(<AiVisibilitySummary projectId="p1" />)
    expect(screen.getByTestId("aiv-appearance").textContent).toBe("3 of 5")
    expect(screen.getByTestId("aiv-summary").textContent).not.toMatch(/\d%/)
    expect(screen.getByTestId("aiv-citations").textContent).toBe("41")
    const cited = screen.getAllByTestId("aiv-citations-platform")
    expect(cited).toHaveLength(1)
    expect(cited[0].querySelector("a").getAttribute("href")).toBe("/app/google-ai-overview/results?runId=r2")
    expect(screen.getByTestId("aiv-mentions").textContent).toBe("3")
    const changes = screen.getAllByTestId("aiv-change").map((c) => c.textContent)
    expect(changes).toEqual(["+50 pts"])
    const platforms = screen.getAllByTestId("aiv-mentions-platform")
    expect(platforms).toHaveLength(1)
    expect(platforms[0].textContent).toContain("Google AI Overview")
    expect(platforms[0].textContent).toContain("3")
    expect(screen.queryByText("ChatGPT")).toBeNull()
  })

  it("shows no change when there is no earlier run to compare with", () => {
    h.summary.mockReturnValue({ data: { data: { overview: OVERVIEW } }, isLoading: false, error: null })
    h.runs.mockReturnValue({ data: { data: RUNS.slice(0, 1) } })
    render(<AiVisibilitySummary projectId="p1" />)
    expect(screen.queryByTestId("aiv-change")).toBeNull()
    expect(screen.getByTestId("aiv-appearance").textContent).toBe("3 of 5")
  })

  it("shows dashes, not zeros, for figures the run could not work out", () => {
    h.summary.mockReturnValue({ data: { data: { overview: { runId: "r2", aiOverview: { rate: null, denominator: 0 }, brandMention: { rate: null, denominator: 0 }, uniqueCitedPages: {} } } }, isLoading: false, error: null })
    h.runs.mockReturnValue({ data: undefined })
    render(<AiVisibilitySummary projectId="p1" />)
    expect(screen.getByTestId("aiv-appearance").textContent).toBe("—")
    expect(screen.getByTestId("aiv-mentions").textContent).toBe("—")
    expect(screen.getByTestId("aiv-citations").textContent).toBe("—")
    expect(screen.getAllByText(/to measure yet/).length).toBeGreaterThan(0)
  })

  it("explains a project with no run yet, a load error, and loading", () => {
    h.runs.mockReturnValue({ data: undefined })
    h.summary.mockReturnValue({ data: { data: { overview: null } }, isLoading: false, error: null })
    const first = render(<AiVisibilitySummary projectId="p1" />)
    expect(screen.getByText(/No Google AI Overview run yet/)).toBeTruthy()
    expect(screen.queryByTestId("aiv-summary")).toBeNull()
    first.unmount()
    h.summary.mockReturnValue({ data: undefined, isLoading: false, error: new Error("x") })
    const second = render(<AiVisibilitySummary projectId="p1" />)
    expect(screen.getByText("Could not load the Google AI Overview results.")).toBeTruthy()
    second.unmount()
    h.summary.mockReturnValue({ data: undefined, isLoading: true, error: null })
    render(<AiVisibilitySummary projectId="p1" />)
    expect(screen.getByTestId("aiv-loading")).toBeTruthy()
  })

  it("does not ask for the run list until there is a run", () => {
    h.summary.mockReturnValue({ data: { data: { overview: null } }, isLoading: false, error: null })
    h.runs.mockReturnValue({ data: undefined })
    render(<AiVisibilitySummary projectId="p1" />)
    expect(h.runs).toHaveBeenCalledWith(null, { page: 1, limit: 5 })
  })
})

describe("details moved here from the removed second card", () => {
  const show = (data) => {
    h.summary.mockReturnValue({ data: { data }, isLoading: false, error: null })
    h.runs.mockReturnValue({ data: undefined })
    render(<AiVisibilitySummary projectId="p1" />)
  }

  it("shows the run line, a link to the page, and the citations block in place of the old rows", () => {
    show({ overview: { ...OVERVIEW, questionSetVersion: 4, location: { name: "Nashik,Nashik,Maharashtra,India", device: "desktop" }, websiteCitation: { count: 1, denominator: 6 }, claude: { websiteCitation: { count: 4, denominator: 6 }, uniqueCitedPages: { citationOccurrences: 4 } } } })
    expect(screen.getByTestId("aiv-run-line").textContent).toBe("Questions v4 · Nashik, Maharashtra, India · Desktop")
    expect(screen.getByRole("link", { name: "Open AI Visibility" }).getAttribute("href")).toBe("/app/google-ai-overview")
    expect(screen.getByTestId("aiv-citations").textContent).toBe("45")
    expect(screen.getByTestId("aiv-citations-detail").textContent).toBe("In 1 of 6 Google overviews · 4 of 6 Claude answers")
    expect(screen.getAllByTestId("aiv-citations-platform").map((p) => p.textContent)).toEqual(["Google AI Overview41", "Claude4"])
    expect(screen.queryByText(/Answers that link to your website/)).toBeNull()
    expect(screen.queryByTestId("aiv-partial")).toBeNull()
  })

  it("says nothing about links it could not measure and notes a partial run", () => {
    show({ overview: { ...OVERVIEW, partial: true } })
    expect(screen.getByTestId("aiv-citations-detail").textContent).toBe("No answers to measure yet")
    expect(screen.getByTestId("aiv-partial").textContent).toContain("Only the searched questions are counted")
  })

  it("says a first run is in progress", () => {
    show({ overview: null, active: { status: "running" } })
    expect(screen.getByText("A Google AI Overview run is in progress.")).toBeTruthy()
  })

  it("has an empty run line when nothing is known", () => {
    expect(runLine(null)).toBe("")
    expect(runLine({ questionSetVersion: 2 })).toBe("Questions v2")
    expect(runLine({ completedAt: "2026-11-12T11:59:00Z" })).toMatch(/^Last run /)
  })
})

describe("with Claude", () => {
  const WITH_CLAUDE = { ...OVERVIEW, claude: { brandMention: { count: 4, denominator: 5, rate: 0.8 }, uniqueCitedPages: { count: 2, citationOccurrences: 9 } } }
  const PREV_BOTH = { id: "r1", status: "completed", metrics: { brandMention: { count: 2, rate: 0.5 }, claude: { brandMention: { count: 3 } } } }

  it("counts mentions and citations across both platforms and lists Claude as a second platform", () => {
    h.summary.mockReturnValue({ data: { data: { overview: WITH_CLAUDE } }, isLoading: false, error: null })
    h.runs.mockReturnValue({ data: { data: [{ id: "r2", status: "completed", metrics: {} }, PREV_BOTH] } })
    render(<AiVisibilitySummary projectId="p1" />)
    expect(screen.getByTestId("aiv-mentions").textContent).toBe("7")
    expect(screen.getByTestId("aiv-citations").textContent).toBe("50")
    expect(screen.getByTestId("aiv-mentions-detail").textContent).toBe("3 of 3 Google overviews · 4 of 5 Claude answers")
    const platforms = screen.getAllByTestId("aiv-mentions-platform").map((p) => p.textContent)
    expect(platforms).toHaveLength(2)
    expect(platforms[0]).toContain("Google AI Overview")
    expect(platforms[0]).toContain("3")
    expect(platforms[1]).toContain("Claude")
    expect(platforms[1]).toContain("4")
    expect(screen.getAllByTestId("aiv-change").map((c) => c.textContent)).toContain("+2")
  })

  it("shows no mention change when the earlier run did not measure Claude (that would be growth from adding a platform)", () => {
    const f = platformFigures(WITH_CLAUDE, { metrics: { brandMention: { count: 1, rate: 0.3 } } })
    expect(f.change).toBeNull()
    expect(f.mentions).toBe(7)
  })

  it("compares citations only with a run that measured the same platforms", () => {
    const prev = { brandMention: { count: 1 }, uniqueCitedPages: { citationOccurrences: 40 } }
    expect(platformFigures(WITH_CLAUDE, { metrics: prev }).citationChange).toBeNull()
    expect(platformFigures(WITH_CLAUDE, { metrics: { ...prev, claude: { uniqueCitedPages: { citationOccurrences: 5 } } } }).citationChange).toEqual({ points: 5, unit: "", good: true })
    expect(platformFigures(OVERVIEW, { metrics: prev }).citationChange.points).toBe(1)
  })

  it("keeps the points change for a Google-only run, and counts a count change in whole numbers", () => {
    expect(platformFigures(OVERVIEW, { metrics: { brandMention: { rate: 0.5 } } }).change).toEqual({ points: 50, good: true })
    expect(countChange(7, 5)).toEqual({ points: 2, unit: "", good: true })
    expect(countChange(5, 7).good).toBe(false)
    expect(countChange(null, 5)).toBeNull()
    expect(changeText({ points: 2, unit: "" })).toBe("+2")
    expect(changeText({ points: -3, unit: "" })).toBe("−3")
  })

  it("keeps a dash for a platform whose figure is unknown and does not invent a total", () => {
    const f = platformFigures({ ...OVERVIEW, brandMention: { count: null, denominator: 0, rate: null }, claude: { brandMention: { count: null, denominator: 0 } } }, null)
    expect(f.mentions).toBeNull()
    expect(f.platforms.map((p) => p.count)).toEqual([null, null])
  })
})
