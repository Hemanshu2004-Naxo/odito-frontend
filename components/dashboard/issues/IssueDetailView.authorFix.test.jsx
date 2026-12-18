import { describe, test, expect, vi, beforeEach } from "vitest"
import "@testing-library/jest-dom/vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import IssueDetailView from "./IssueDetailView"
import apiService from "@/lib/apiService"

/**
 * The Author & Schema fix panel inside the REAL IssueDetailView: shown for the 7 author/schema issue types when the URL
 * has a task and WordPress is connected; never for other issues, without a task, or without WordPress.
 */
vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProject: { _id: "project-1" } }) }))
vi.mock("@/lib/socketService", () => ({
  default: {
    onTaskImplemented: vi.fn(), onTaskVerified: vi.fn(), onTaskReopened: vi.fn(),
    offTaskImplemented: vi.fn(), offTaskVerified: vi.fn(), offTaskReopened: vi.fn(), joinProject: vi.fn(),
  },
}))
vi.mock("@/components/issue-context/CurrentStateRenderer", () => ({ default: () => <div data-testid="current-state-renderer" /> }))
vi.mock("@/components/recommendations/RecommendationCodeBlock", () => ({ default: ({ content }) => <pre>{content}</pre> }))
vi.mock("@/components/recommendations/RecommendationDiffViewer", () => ({ default: () => null }))
vi.mock("@/components/recommendations/RecommendationLoadingState", () => ({ default: () => <div>loading</div> }))

let taskMapData = {}
let wpConnected = true
const capabilityCalls = []
vi.mock("@/hooks/useDashboardQueries", () => ({
  useIssueUrls: () => ({ data: null, isLoading: false }),
  useActiveTaskUrls: () => ({ data: { data: { taskMap: taskMapData, fixedUrls: [], fixedCount: 0 } } }),
  useWordPressCapabilities: (_p, opts) => { capabilityCalls.push(!!opts?.enabled); return { data: opts?.enabled ? { data: { connected: wpConnected, provider: "rank_math", bridgeInstalled: true } } : undefined } },
  useWordPressSiteSchema: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
  useWordPressPageResolution: () => ({ data: undefined, isLoading: false, isError: false }),
  useWordPressH1Context: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
  useWordPressSeoData: () => ({ data: undefined, isLoading: false, isError: false }),
  useLinkTaskRecommendation: () => ({ mutate: vi.fn(), isPending: false }),
  useRecommendationById: () => ({ data: undefined, isLoading: false }),
}))
vi.mock("@/lib/apiService", () => ({
  default: {
    getIssueContext: vi.fn().mockResolvedValue({ success: true, data: null }),
    request: vi.fn().mockResolvedValue({ success: true, data: null }),
    createTask: vi.fn(), updateTaskStatus: vi.fn(), linkTaskRecommendation: vi.fn(), getRecommendationById: vi.fn(),
    startInvestigation: vi.fn(), getInvestigation: vi.fn(),
    getAuthorSchemaFix: vi.fn(), getAuthorProfile: vi.fn(),
  },
}))

const PAGE = "https://blog.example/post/"
function renderView(issue_code) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <IssueDetailView issue={{ issue_code, title: issue_code, category: "E-E-A-T", affected_urls: [PAGE] }} initialSelUrl={PAGE} initialMode="ai" />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  capabilityCalls.length = 0
  taskMapData = { [PAGE]: { _id: "task-9", status: "task_created", issueKey: "author_name_bio" } }
  wpConnected = true
  apiService.getAuthorSchemaFix.mockResolvedValue({ success: true, data: { plan: null } })
})

describe("Author & Schema fix panel on the issue page", () => {
  test("an author issue with a task on a connected WordPress site shows the panel and loads that task's plan", async () => {
    renderView("author_name_bio")
    expect(await screen.findByTestId("author-schema-fix-panel")).toBeInTheDocument()
    await waitFor(() => expect(apiService.getAuthorSchemaFix).toHaveBeenCalledWith("task-9"))
    expect(capabilityCalls).toContain(true)
  })

  test("not shown without WordPress, without a task, or for an issue outside the seven", async () => {
    wpConnected = false
    const a = renderView("heading_hierarchy_skipped")
    expect(screen.queryByTestId("author-schema-fix-panel")).not.toBeInTheDocument()
    a.unmount()
    wpConnected = true
    taskMapData = {}
    const b = renderView("multiple_h1_tags")
    expect(screen.queryByTestId("author-schema-fix-panel")).not.toBeInTheDocument()
    b.unmount()
    taskMapData = { [PAGE]: { _id: "task-9", status: "task_created" } }
    renderView("meta_description_missing")
    expect(screen.queryByTestId("author-schema-fix-panel")).not.toBeInTheDocument()
  })
})
