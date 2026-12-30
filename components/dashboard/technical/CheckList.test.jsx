import { describe, test, expect, vi } from "vitest"
import "@testing-library/jest-dom/vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { withPageHeader } from "@/test-utils/pageHeader"

vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProject: { _id: "p1", project_name: "Krishna Eye Centre" } }) }))
// OnPageIssuesView (the source of SEV / Chip / StatCard) pulls in the API layer; its look is tested with that page.
vi.mock("@/components/dashboard/issues/OnPageIssuesView", () => ({
  SEV: { high: { pill: "p", bar: "b", accent: "a", value: "v" }, medium: { pill: "p", bar: "b", accent: "a", value: "v" } },
  Chip: ({ children, onClick }) => <button type="button" onClick={onClick}>{children}</button>,
  StatCard: ({ label, value, onClick }) => <button type="button" onClick={onClick}>{label} {value}</button>,
}))
vi.mock("next/link", () => ({ default: ({ href, children, ...p }) => <a href={href} {...p}>{children}</a> }))

import CheckList from "./CheckList"

const data = {
  summary: { critical: 2, warnings: 1, passed: 1, total: 4, healthScore: 70 },
  checks: [
    { name: "Security Headers", status: "fail", message: "Not sent on any page", affected_pages: 161, impact_percentage: 100, impact_basis: "pages_affected_ratio", difficulty: "Medium" },
    { name: "Canonical Tags", status: "fail", message: "1 page", affected_pages: 1, impact_percentage: 1, impact_basis: "pages_affected_ratio", difficulty: "Easy" },
    { name: "Noindex on Key Pages", status: "warning", message: "2 pages", affected_pages: 2, impact_percentage: 2, impact_basis: "pages_affected_ratio", difficulty: "Easy" },
    { name: "Robots.txt", status: "pass", message: "Valid" },
  ],
}

describe("Technical checks (design reference)", () => {
  test("the title, breadcrumb and health note go to the shell header", () => {
    render(withPageHeader(<CheckList onSelectCheck={() => {}} technicalData={data} />))
    expect(screen.getByRole("heading", { level: 1, name: "Technical" })).toBeInTheDocument()
    expect(screen.getByTestId("page-header-breadcrumb").textContent).toBe("Dashboard / SEO / Site audit")
    expect(screen.getByTestId("tc-meta").textContent).toBe("Technical health 70% · Krishna Eye Centre")
  })

  test("critical checks raise the red 'Start here' alert; Show critical filters the list; failed checks are listed first", () => {
    render(withPageHeader(<CheckList onSelectCheck={() => {}} technicalData={data} />))
    const alert = screen.getByTestId("tc-alert")
    expect(alert.textContent).toMatch(/Start here: 2 critical checks need action\. Begin with Security Headers \(Medium\), which affects 100% of crawled pages/)
    expect(alert.className).toMatch(/border-poor-border/)
    fireEvent.click(screen.getByRole("button", { name: "Show critical" }))
    expect(screen.getByText("Critical · 2")).toBeInTheDocument()
    expect(screen.queryByText("Robots.txt")).toBeNull()
  })

  test("with no critical check the alert is a green all-clear", () => {
    render(withPageHeader(<CheckList onSelectCheck={() => {}} technicalData={{ summary: { critical: 0, warnings: 0, passed: 1, total: 1, healthScore: 100 }, checks: [data.checks[3]] }} />))
    expect(screen.getByTestId("tc-alert").textContent).toBe("No critical checks right now — nice work.")
    expect(screen.getByTestId("tc-alert").className).toMatch(/border-good-border/)
  })

  test("Fix with AI asks the AI Agent about that check; a click on the row opens its details", () => {
    const onSelect = vi.fn()
    render(withPageHeader(<CheckList onSelectCheck={onSelect} technicalData={data} />))
    const link = screen.getAllByRole("link", { name: /with the AI Agent/ })[0]
    const ask = decodeURIComponent(link.getAttribute("href").split("?ask=")[1])
    expect(ask).toContain('Help me fix this Technical issue: "Security Headers"')
    fireEvent.click(link.parentElement) // the row
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0][0].name).toBe("Security Headers")
  })
})
