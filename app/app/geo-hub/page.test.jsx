import { describe, test, expect, vi, beforeEach } from "vitest"
import { render, screen, act } from "@testing-library/react"

/**
 * GEO Hub issue route states (GEO Hub audit, 2026-11-26):
 *  - a failed detail request, a rule with no failing page, and a retired rule each say what happened
 *    (they all used to read "Issue not found.");
 *  - switching issues remounts the detail view (no selected URL / Fix Assistant state carried over).
 */

let searchIssue = "GEO-059"
let detail = { data: undefined, isLoading: false, isError: false }
const mounts = []

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => ({ get: (k) => (k === "issue" ? searchIssue : null) }),
}))
vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProject: { _id: "project-1" } }) }))
vi.mock("@/components/dashboard/ai-audit/geo/GeoHubPageContent", () => ({ default: () => <div data-testid="hub" /> }))
vi.mock("@/app/onpage/components/PageDetailView", () => ({ default: () => <div data-testid="page-detail" /> }))
vi.mock("@/hooks/useDashboardQueries", () => ({
  useGEOHubIssueDetail: () => detail,
  usePageAIIssues: () => ({ data: undefined, isLoading: false, error: null }),
}))
vi.mock("@/components/dashboard/issues/UnifiedIssueDetailView", async () => {
  const React = await import("react")
  return {
    default: function Detail({ issue }) {
      const [id] = React.useState(() => { mounts.push(issue.rule_id); return mounts.length })
      return <div data-testid="detail" data-rule={issue.rule_id} data-instance={id} />
    },
  }
})

const { default: GeoHubPage } = await import("./page.jsx")

beforeEach(() => { mounts.length = 0; searchIssue = "GEO-059" })

describe("GEO Hub issue route", () => {
  test("a failed request is an error, not 'not found'", () => {
    detail = { data: undefined, isLoading: false, isError: true }
    render(<GeoHubPage />)
    const el = screen.getByTestId("geo-issue-empty")
    expect(el.dataset.reason).toBe("error")
    expect(el.getAttribute("role")).toBe("alert")
  })

  test("a rule with no failing page and a retired rule get their own message", () => {
    detail = { data: { success: true, data: null, reason: "no_findings", applicable_pages: 4 }, isLoading: false, isError: false }
    const { unmount } = render(<GeoHubPage />)
    expect(screen.getByTestId("geo-issue-empty").textContent).toMatch(/No page has this issue/)
    unmount()
    detail = { data: { success: true, data: null, reason: "retired" }, isLoading: false, isError: false }
    render(<GeoHubPage />)
    expect(screen.getByTestId("geo-issue-empty").textContent).toMatch(/no longer reported/)
  })

  test("switching to another issue remounts the detail view", () => {
    detail = { data: { success: true, data: { rule_id: "GEO-059" } }, isLoading: false, isError: false }
    const { rerender } = render(<GeoHubPage />)
    const first = screen.getByTestId("detail").dataset.instance
    searchIssue = "GEO-063"
    detail = { data: { success: true, data: { rule_id: "GEO-063" } }, isLoading: false, isError: false }
    act(() => rerender(<GeoHubPage />))
    expect(screen.getByTestId("detail").dataset.rule).toBe("GEO-063")
    expect(screen.getByTestId("detail").dataset.instance).not.toBe(first)
  })
})
