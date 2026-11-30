import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, within, fireEvent, cleanup } from "@testing-library/react"

const h = vi.hoisted(() => ({
  rows: [],
  evidenceItem: vi.fn(),
  history: vi.fn(),
}))

vi.mock("@/hooks/useGoogleAioVisibility", () => ({
  useRunEvidence: () => ({ data: { data: h.rows }, isLoading: false, error: null }),
  useRetryFailedGoogleAioQuestions: () => ({ mutate: vi.fn(), isPending: false, error: null }),
  useEvidenceItem: (...args) => h.evidenceItem(...args),
  useQuestionHistory: (...args) => h.history(...args),
}))

import QuestionResultsTable from "./QuestionResultsTable"

const row = (n, extra = {}) => ({ questionId: `q${n}`, position: n, question: `Question ${n}?`, intent: "local_discovery", observation: "ai_overview_shown", brandMentioned: true, websiteCited: true, referencesStatus: "ok", ...extra })

beforeEach(() => {
  h.rows = [row(1), row(2), row(3)]
  h.evidenceItem.mockReset().mockImplementation((_p, _r, questionId) => ({
    isLoading: false, error: null,
    data: { data: { questionSetVersion: 1, question: `Exact search for ${questionId}`, status: "completed", observation: "ai_overview_shown", aiOverviewPresent: true, brandMentioned: true, websiteCited: true, referencesStatus: "ok", referenceCount: 0, references: [], overview: { text: "AI text" }, location: {}, device: "desktop" } },
  }))
  h.history.mockReset().mockReturnValue({ isLoading: false, error: null, data: { data: [] } })
})
afterEach(cleanup)

describe("QuestionResultsTable evidence dropdown", () => {
  it("shows no evidence, and requests none, until a question is opened", () => {
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    expect(screen.queryByTestId("aio-evidence-row")).toBeNull()
    expect(h.evidenceItem).not.toHaveBeenCalled()
    expect(screen.getAllByRole("button", { name: /Show evidence for question/ })).toHaveLength(3)
  })

  it("opens the evidence in a row right under that question, not in a drawer", () => {
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    const button = screen.getByRole("button", { name: "Show evidence for question 2" })
    expect(button.getAttribute("aria-expanded")).toBe("false")
    fireEvent.click(button)
    expect(button.getAttribute("aria-expanded")).toBe("true")
    expect(button.getAttribute("aria-label")).toBe("Hide evidence for question 2")
    const open = screen.getByTestId("aio-evidence-row")
    expect(within(open).getByTestId("aio-evidence-detail")).toBeTruthy()
    expect(within(open).getByText("This question over time")).toBeTruthy()
    // directly after question 2's own row
    expect(open.previousElementSibling.textContent).toContain("Question 2?")
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(h.evidenceItem).toHaveBeenCalledWith("p1", "r1", "q2", { enabled: true })
  })

  it("closes again, and lets several questions stay open at once", () => {
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    fireEvent.click(screen.getByRole("button", { name: "Show evidence for question 1" }))
    fireEvent.click(screen.getByRole("button", { name: "Show evidence for question 3" }))
    expect(screen.getAllByTestId("aio-evidence-row")).toHaveLength(2)
    fireEvent.click(screen.getByRole("button", { name: "Hide evidence for question 1" }))
    expect(screen.getAllByTestId("aio-evidence-row")).toHaveLength(1)
    expect(screen.getByTestId("aio-evidence-row").previousElementSibling.textContent).toContain("Question 3?")
  })

  it("says so when the evidence cannot be loaded", () => {
    h.evidenceItem.mockReturnValue({ isLoading: false, error: { status: 404 }, data: undefined })
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    fireEvent.click(screen.getByRole("button", { name: "Show evidence for question 1" }))
    expect(screen.getByText("This evidence is not available.")).toBeTruthy()
  })
})

describe("QuestionResultsTable with Claude", () => {
  const claudePart = (status, extra = {}) => ({ status, brandMentioned: true, websiteCited: false, referencesStatus: "available", ...extra })

  it("adds Claude's mention and citation columns only for a run that asked Claude", () => {
    h.rows = [row(1), row(2)]
    const first = render(<QuestionResultsTable projectId="p1" runId="r1" />)
    expect(screen.queryByText("Claude mentions you")).toBeNull()
    first.unmount()
    h.rows = [row(1, { claude: claudePart("succeeded") }), row(2, { claude: claudePart("succeeded", { brandMentioned: false, websiteCited: true }) })]
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    expect(screen.getByText("Claude mentions you")).toBeTruthy()
    expect(screen.getByText("Claude cites your site")).toBeTruthy()
    const mention = screen.getAllByTestId("claude-mention-cell").map((c) => c.textContent)
    const cited = screen.getAllByTestId("claude-cited-cell").map((c) => c.textContent)
    expect(mention).toEqual(["Yes", "No"])
    expect(cited).toEqual(["No", "Yes"])
  })

  it("shows why a Claude question has no answer instead of a No", () => {
    h.rows = [row(1, { claude: claudePart("failed") }), row(2, { claude: claudePart("skipped") }), row(3, { claude: claudePart("succeeded", { referencesStatus: "unavailable", websiteCited: null }) })]
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    expect(screen.getAllByTestId("claude-mention-cell").map((c) => c.textContent)).toEqual(["Failed", "Not sent", "Yes"])
    expect(screen.getAllByTestId("claude-cited-cell").map((c) => c.textContent)).toEqual(["Failed", "Not sent", "No sources"])
  })

  it("counts failed Claude questions in Retry failed, even when every Google search worked", () => {
    h.rows = [row(1, { claude: claudePart("failed") }), row(2, { claude: claudePart("failed") }), row(3, { claude: claudePart("succeeded") })]
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    expect(screen.getByRole("button", { name: "Retry failed (2)" })).toBeTruthy()
  })

  it("opens Claude's answer in the same dropdown row as Google's evidence", () => {
    h.rows = [row(1, { claude: claudePart("succeeded") })]
    h.evidenceItem.mockImplementation(() => ({ isLoading: false, error: null, data: { data: { questionSetVersion: 1, question: "Q?", status: "succeeded", observation: "ai_overview", aiOverviewPresent: true, brandMentioned: true, websiteCited: true, referencesStatus: "available", referenceCount: 0, references: [], overview: { text: "AI text" }, location: {}, device: "desktop", claude: { status: "succeeded", model: "claude-sonnet-4-5", text: "Claude says hi", references: [], referenceCount: 0, referencesStatus: "unavailable", brandMentioned: true } } } }))
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    fireEvent.click(screen.getByRole("button", { name: "Show evidence for question 1" }))
    const open = screen.getByTestId("aio-evidence-row")
    expect(within(open).getByTestId("claude-answer").textContent).toBe("Claude says hi")
    expect(open.querySelector("td").getAttribute("colspan")).toBe("8")
  })

  it("keeps six columns for a Google-only run", () => {
    h.rows = [row(1)]
    render(<QuestionResultsTable projectId="p1" runId="r1" />)
    fireEvent.click(screen.getByRole("button", { name: "Show evidence for question 1" }))
    expect(screen.getByTestId("aio-evidence-row").querySelector("td").getAttribute("colspan")).toBe("6")
    expect(screen.queryByTestId("claude-evidence")).toBeNull()
  })
})
