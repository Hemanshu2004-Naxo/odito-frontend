import { describe, test, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import UnifiedIssueDetailView from "./UnifiedIssueDetailView"

/**
 * "Pages affected %" on the AI hub issue pages (GEO Hub audit, 2026-11-26): it used to show the severity-based
 * impact_score (critical 9 / high 7 / medium 5) as if it were a share of pages — seven GEO issues with 11 affected
 * pages each showed 5 %, 7 % or 9 %. It now shows affected_percent from the API (affected / applicable pages),
 * and "—" when the API has no denominator.
 */

const PROJECT = { _id: "project-1", main_url: "https://krishnaeyecentre.com/" }

vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProject: PROJECT }) }))
vi.mock("@/lib/socketService", () => ({
  default: { onTaskImplemented: vi.fn(), onTaskVerified: vi.fn(), onTaskReopened: vi.fn(), offTaskImplemented: vi.fn(), offTaskVerified: vi.fn(), offTaskReopened: vi.fn(), joinProject: vi.fn() },
}))
vi.mock("@/components/recommendations/RecommendationCodeBlock", () => ({ default: () => null }))
vi.mock("@/components/recommendations/RecommendationDiffViewer", () => ({ default: () => null }))
vi.mock("@/components/recommendations/RecommendationLoadingState", () => ({ default: () => null }))
vi.mock("@/components/issue-context/CurrentStateRenderer", () => ({ default: () => null }))
vi.mock("@/components/diy/DIYRenderer", () => ({ default: () => null }))
vi.mock("@/hooks/useDashboardQueries", () => ({
  useIssueUrls: () => ({ data: null, isLoading: false }),
  useActiveTaskUrls: () => ({ data: { data: { taskMap: {}, fixedUrls: [], fixedCount: 0 } } }),
  useWordPressCapabilities: () => ({ data: { data: { connected: false } } }),
  useWordPressSiteSchema: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
  useWordPressPageResolution: () => ({ data: undefined, isLoading: false, isError: false }),
  useWordPressH1Context: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
  useWordPressSeoData: () => ({ data: undefined, isLoading: false, isError: false }),
  useLinkTaskRecommendation: () => ({ mutate: vi.fn(), isPending: false }),
  useRecommendationById: () => ({ data: null, isLoading: false }),
}))
vi.mock("@/lib/apiService", () => ({
  default: {
    startInvestigation: vi.fn(), getInvestigation: vi.fn(), cancelInvestigation: vi.fn(), prepareInvestigationFix: vi.fn(), approveInvestigation: vi.fn(), verifyInvestigation: vi.fn(),
    getIssueContext: vi.fn().mockResolvedValue({ success: true, data: null }),
    request: vi.fn(), createTask: vi.fn(), updateTaskStatus: vi.fn(), applyWordPressFix: vi.fn(), linkTaskRecommendation: vi.fn(), getRecommendationById: vi.fn(),
  },
}))

const BASE = {
  rule_id: "GEO-063", issue_title: "City Name Missing from H1 or Opening Content", issue_description: "d", recommendation: "r",
  severity: "high", impact_score: 7, card: "knowledge_graph_score",
  pages_affected: 1, affected_urls: ["https://krishnaeyecentre.com/krishna-contact"],
}

function renderIssue(issue) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <UnifiedIssueDetailView issue={issue} onBack={() => {}} issueTypeName="GEO Hub" />
    </QueryClientProvider>,
  )
}

describe("Pages affected % on AI hub issue pages", () => {
  test("shows affected / applicable pages from the API, not the severity impact score", () => {
    renderIssue({ ...BASE, applicable_pages: 4, affected_percent: 25 })
    expect(screen.getByTestId("issue-affected-percent").textContent).toBe("25%")
    expect(screen.getByText(/25% of the 4 pages this check applies to/)).toBeTruthy()
    expect(screen.queryByText("7%")).toBeNull()
  })

  test("shows a dash when the API has no denominator (older API, domain rule, or guarded mismatch)", () => {
    renderIssue({ ...BASE })
    expect(screen.getByTestId("issue-affected-percent").textContent).toBe("—")
    expect(screen.queryByText(/% of pages analyzed/)).toBeNull()
  })

  test("a GEO rule with rule_scope 'domain' still renders the page layout, not the robots.txt/llms.txt view", () => {
    renderIssue({ ...BASE, rule_id: "GEO-065", rule_scope: "domain", applicable_pages: null, affected_percent: null })
    expect(screen.getByTestId("issue-affected-percent").textContent).toBe("—")
    expect(screen.queryByText(/Fix Assistant — Domain Configuration/)).toBeNull()
  })
})
