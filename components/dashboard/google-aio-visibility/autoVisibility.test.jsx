import "@testing-library/jest-dom/vitest"
import { describe, test, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"

const h = vi.hoisted(() => ({
  summary: null, approved: null, evidence: { isLoading: false, data: { data: [] } }, trend: { data: { data: { points: [] } } },
  save: { mutate: vi.fn(), isPending: false, error: null }, edit: { mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null },
}))
vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProject: { _id: "p1" } }) }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams("") }))
vi.mock("@/hooks/useAiVisibilityQuestions", () => ({
  useApprovedQuestionSet: () => h.approved, useBusinessProfile: () => ({ data: { data: { completeness: { conflicts: [] } } } }), useSaveBusinessProfile: () => h.save, useEditApprovedQuestions: () => h.edit, useGenerateDraft: () => ({ mutate: vi.fn() }),
}))
const idle = { mutate: vi.fn(), isPending: false, error: null }
vi.mock("@/hooks/useGoogleAioVisibility", () => ({
  useGoogleAioSummary: () => h.summary, useGoogleAioRun: () => ({ data: null }), useCancelGoogleAioRun: () => idle, useGoogleAioLiveProgress: () => null, useStartGoogleAioRun: () => idle,
  useRunEvidence: () => h.evidence, useRetryFailedGoogleAioQuestions: () => idle, useQuestionSelection: () => ({ data: null }), useGoogleAioTrend: () => h.trend,
}))
vi.mock("../shared/profile/ProfileDialog", () => ({ default: () => null }))

import GoogleAioDashboard from "./GoogleAioDashboard"
import EditQuestionsDialog from "./EditQuestionsDialog"
import FieldSource from "../shared/profile/FieldSource"
import { withPageHeader } from "@/test-utils/pageHeader"

const c = (o = {}) => ({ answers: 3, scored: 3, named: 0, possible: 0, withSources: 3, cited: 0, foundNotCited: 0, noSearch: 0, ...o })
const rate = (count, denominator) => ({ count, denominator, rate: count / denominator })
const overview = (o = {}) => ({
  runId: "r1", status: "completed", completedAt: "2026-12-29T10:00:00Z", questionSetVersion: 1, questionsPlanned: 6, questionsAnswered: 6, trigger: "auto", comparableRuns: 1,
  aiOverview: rate(3, 6), brandMention: rate(0, 3), websiteCitation: rate(0, 3), uniqueCitedPages: { count: 0 }, competitors: [], limitations: [], claude: { questions: { planned: 6, answered: 3 }, brandMention: rate(0, 3), websiteCitation: rate(0, 3) },
  total: { google: c(), claude: c() }, places: [{ level: "city", location: "Houston,Texas,United States", google: c({ answers: 1, scored: 1, withSources: 1 }), claude: c({ answers: 1, scored: 1, withSources: 1 }) }, { level: "country", location: "United States", google: c(), claude: c() }],
  companies: [{ name: "WebFX", answers: 4, google: 2, claude: 2 }], sites: [{ host: "clutch.co", answers: 5, isOwned: false }], ...o,
})
const show = (data) => { h.summary = { isLoading: false, data: { data: { latest: null, active: null, overview: null, auto: null, limit: { reached: false }, ...data } } }; return render(withPageHeader(<GoogleAioDashboard />)) }
const SET = { id: "s1", version: 1, automatic: true, counts: { enabled: 6 }, questions: [1, 2, 3, 4].map((n) => ({ id: `q${n}`, text: `Question ${n}?`, enabled: true })) }
beforeEach(() => { h.approved = { data: { data: SET } }; h.save.mutate.mockReset(); h.edit.mutate.mockReset(); h.edit.error = null; h.evidence = { isLoading: false, data: { data: [] } } })

describe("results", () => {
  test("not named: leads with who was named and the cited websites, as a first snapshot, without percentages", () => {
    const { container } = show({ overview: overview() })
    expect(screen.getByRole("heading", { name: "Your business was not named" })).toBeInTheDocument()
    expect(screen.getByText(/^First snapshot/)).toBeInTheDocument()
    const box = screen.getByTestId("aiv-headline")
    expect(within(box).getByText("WebFX")).toBeInTheDocument()
    expect(within(box).getByText("clutch.co")).toBeInTheDocument()
    expect(within(box).getByText("Houston")).toBeInTheDocument()
    expect(within(box).getByText("named in 0 of 2, cited in 0 of 2")).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/\d%/)
    expect(screen.getByText(/^Last automatic run/)).toBeInTheDocument()
  })
  test("named: says in how many answers; possible names, unsearched answers and found pages are explained", () => {
    show({ overview: overview({ total: { google: c({ named: 1, scored: 2, possible: 1 }), claude: c({ named: 1, noSearch: 1, foundNotCited: 2 }) } }) })
    expect(screen.getByRole("heading", { name: "Named in 2 of 5 answers" })).toBeInTheDocument()
    expect(screen.getByText("1 with a similar name we could not confirm")).toBeInTheDocument()
    expect(screen.getByText("1 answered without searching the web · your website was found but not cited in 2")).toBeInTheDocument()
  })
  test("the trend appears from the third run of the same questions", () => {
    const point = (n, v = 1) => ({ runId: `r${n}`, at: "2026-12-01T00:00:00Z", questionSetVersion: v, counts: { mention: { count: n, denominator: 6 } } })
    h.trend = { data: { data: { points: [point(1), point(2), point(3), point(4, 9)] } } }
    show({ overview: overview({ comparableRuns: 2 }) })
    expect(screen.queryByTestId("aiv-trend")).toBeNull()
    show({ overview: overview({ comparableRuns: 3 }) })
    expect(within(screen.getByTestId("aiv-trend")).getAllByRole("row")).toHaveLength(4)
  })
  test("the table: a similar name is Possible, an answer without a search is not 'No'", () => {
    h.evidence = { isLoading: false, data: { data: [{ questionId: "q1", position: 1, question: "Q?", observation: "ai_overview", mentionStatus: "possible", matchedName: "infinite global", brandMentioned: null, websiteCited: false, level: "city", location: { name: "Houston,Texas,United States" }, claude: { status: "succeeded", brandMentioned: false, websiteCited: null, searched: false } }] } }
    show({ overview: overview() })
    expect(screen.getByText("Possible")).toBeInTheDocument()
    expect(screen.getByText("No web search")).toBeInTheDocument()
    expect(screen.getByText(/asked in Houston/)).toBeInTheDocument()
  })
})

describe("automatic check", () => {
  test("while it works: one plain sentence, no request to set things up", () => {
    h.approved = { data: { data: null } }
    show({ auto: { status: "working", step: "profile" } })
    expect(screen.getByRole("status")).toHaveTextContent("Reading your website")
    expect(screen.queryByText("No Google AI Overview run yet")).toBeNull()
  })
  test("asks only what is missing and sends only that", () => {
    show({ auto: { status: "needs_input", step: "profile", question: { fields: ["country"], reason: "site_blocked" } } })
    expect(screen.getByText(/did not let us read it/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Services/)).toBeNull()
    expect(screen.getByRole("button", { name: "Save and continue" })).toBeDisabled()
    fireEvent.change(screen.getByLabelText("Target country"), { target: { value: "US" } })
    fireEvent.click(screen.getByRole("button", { name: "Save and continue" }))
    expect(h.save.mutate).toHaveBeenCalledWith({ country: "US" })
  })
  test("delays, a hacked website and the daily limit are explained", () => {
    show({ auto: { status: "delayed", reason: "ACCOUNT_DAILY_LIMIT", availableAt: "2026-12-30T00:00:00Z", suspiciousPages: ["https://a.example/slot-gacor"] }, limit: { reached: true, availableAt: "2026-12-30T00:00:00Z" } })
    expect(screen.getByText(/will try again/)).toHaveTextContent("Your account has reached its daily limit")
    expect(screen.getByText(/may have been hacked/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Run 6 questions" })).toBeDisabled()
  })
  test("a project without an automatic check looks as before", () => {
    h.approved = { data: { data: { id: "s2", version: 2 } } }
    show({})
    expect(screen.getByText("No Google AI Overview run yet")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Run 5 questions" })[0]).toBeEnabled()
    expect(screen.queryByRole("button", { name: "Edit questions" })).toBeNull()
  })
})

describe("editing", () => {
  test("sends the version and every question; unchanged cannot be saved; at least three stay", () => {
    render(<EditQuestionsDialog open onOpenChange={() => {}} projectId="p1" set={SET} />)
    const button = screen.getByRole("button", { name: "Save new version" })
    expect(button).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: "Remove question 4" }))
    expect(screen.getByRole("button", { name: "Remove question 1" })).toBeDisabled()
    fireEvent.change(screen.getByLabelText("Question 1"), { target: { value: " Who is best? " } })
    fireEvent.click(button)
    expect(h.edit.mutate.mock.calls[0][0]).toEqual({ version: 1, questions: [{ id: "q1", text: "Who is best?" }, { id: "q2", text: "Question 2?" }, { id: "q3", text: "Question 3?" }] })
  })
  test("a refused question shows its reason at the question", () => {
    h.edit.error = { status: 422, details: { issues: [{ index: 1, code: "DUPLICATE_QUESTION" }] } }
    render(<EditQuestionsDialog open onOpenChange={() => {}} projectId="p1" set={SET} />)
    expect(screen.getByLabelText("Question 2")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getAllByRole("alert")).toHaveLength(1)
  })
})

describe("profile sources", () => {
  const facts = [{ value: "SEO", sourceUrl: "https://a.example/services", evidence: "We offer SEO", origin: "found" }]
  test("shows the page and the quoted words, only while the value is unchanged, and never links to a non-web address", () => {
    const { rerender, container } = render(<FieldSource facts={facts} current={["SEO"]} />)
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://a.example/services")
    expect(screen.getByText(/We offer SEO/)).toBeInTheDocument()
    rerender(<FieldSource facts={[{ ...facts[0], sourceUrl: "javascript:alert(1)" }]} current={["SEO"]} />)
    expect(screen.queryByRole("link")).toBeNull()
    rerender(<FieldSource facts={facts} current={["Web design"]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
