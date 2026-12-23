import React from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import "@testing-library/jest-dom/vitest"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

vi.mock("next/link", () => ({ default: ({ href, children, ...p }) => <a href={href} {...p}>{children}</a> }))
vi.mock("@/services/agentService", () => ({ default: { getSchemaTypeCheck: vi.fn(), previewSchemaTypes: vi.fn(), applySchemaTypes: vi.fn(), retrySchemaTypeCheck: vi.fn() } }))
vi.mock("@/lib/apiService", () => ({ default: { rollbackAuthorSchemaFix: vi.fn() } }))

import agentService from "@/services/agentService"
import apiService from "@/lib/apiService"
import SchemaTypeCard from "./SchemaTypeCard"

const U = (s) => `https://any.test/${s}/`
const check = (over) => ({ pageType: "legal", label: "Policy page", currentTypes: ["Article", "WebPage"], recommended: ["WebPage"], reason: "It sets out terms.", confidence: "high", needsReview: false, source: "Rank Math", keeps: ["Organization"], verdict: "fix", code: null, note: null, ...over })
const page = (slug, over = {}, c = {}) => ({ url: U(slug), state: "checked", error: null, check: check(c), jsonLd: null, taskId: null, chosenType: null, fixState: null, fixError: null, recheck: null, outcome: null, message: null, plan: null, ...over })
const plan = (slug, over = {}) => ({ id: `plan-${slug}`, fingerprint: `fp-${slug}`, pageStatus: "ready", changed: false, canUndo: false, nodes: [{ nodeId: "a", before: { "@type": "Article", headline: "Old" }, after: null }], ...over })
const VIEW = (pages, over = {}) => ({ id: "c1", issueCode: "invalid_schema_type", site: { state: "ready", ready: true }, job: { kind: "check", running: false, done: pages.length, total: pages.length }, editableTypes: ["WebPage", "AboutPage", "ContactPage", "CollectionPage"], pages, ...over })
const PAGES = () => [
  page("policy"), page("contact", {}, { label: "Contact page", recommended: ["ContactPage"] }),
  page("package-testing", {}, { label: "Service page", verdict: "needs_review", needsReview: true, confidence: "low", note: "Odito is not sure what this page is." }),
  page("blog", {}, { label: "Blog list", verdict: "manual", note: "Blog list pages are manual for now." }),
]
const ok = (data) => ({ success: true, data })
const show = (view) => {
  agentService.getSchemaTypeCheck.mockResolvedValue(ok(view))
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SchemaTypeCard projectId="p1" checkId="c1" /></QueryClientProvider>)
}
beforeEach(() => { vi.clearAllMocks(); agentService.previewSchemaTypes.mockResolvedValue(ok(VIEW(PAGES()))); agentService.applySchemaTypes.mockResolvedValue(ok(VIEW(PAGES()))) })
afterEach(cleanup)

describe("SchemaTypeCard", () => {
  test("progress names the page being checked", async () => {
    show(VIEW(PAGES(), { job: { kind: "check", running: true, done: 3, total: 9 } }))
    expect(await screen.findByText("Checking 4 of 9 pages")).toBeInTheDocument()
    expect(screen.queryByText(/Shall I generate/)).toBeNull()
  })

  test("table with every column, manual reason and the first question; needs review is not counted", async () => {
    show(VIEW(PAGES()))
    const table = await screen.findByRole("table")
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Page", "What it is", "Current schema", "Recommended", "Reason", "Confidence"])
    expect(within(table).getByText("Needs review")).toBeInTheDocument()
    expect(within(table).getByText("Blog list pages are manual for now.")).toBeInTheDocument()
    expect(screen.getByText("Shall I generate the correct schema for these 2 pages?")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Generate all" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", {}))
  })

  const blocked = (slug) => page(slug, { state: "failed", blocked: true, check: null, error: { code: "ANALYZER_OUTDATED", message: "Down." } })
  test("page-type service down: one message and Try again instead of a row per page", async () => {
    show(VIEW(["a", "b", "c"].map(blocked), { problem: { message: "Down.", pages: 3 } }))
    expect(await screen.findAllByText("Down.")).toHaveLength(1)
    expect(screen.queryByRole("table")).toBeNull()
    expect(screen.queryByText(/nothing Odito can change/)).toBeNull()
    agentService.retrySchemaTypeCheck.mockResolvedValue(ok(VIEW(PAGES())))
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("table")).toBeInTheDocument()
    expect(agentService.retrySchemaTypeCheck).toHaveBeenCalledWith("p1", "c1")
  })
  test("only some pages blocked: the others keep their rows and choices", async () => {
    show(VIEW([page("policy"), blocked("b")], { problem: { message: "Down.", pages: 1 } }))
    expect(await screen.findByText("1 page could not be checked")).toBeInTheDocument()
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(2)
    expect(screen.getByRole("button", { name: "Generate all" })).toBeInTheDocument()
  })

  test("Choose pages: every row has a checkbox, only fixable pages can be ticked; Not now changes nothing", async () => {
    show(VIEW(PAGES()))
    fireEvent.click(await screen.findByRole("button", { name: "Choose pages" }))
    expect(screen.getAllByRole("checkbox")).toHaveLength(4)
    expect(screen.getAllByRole("checkbox").filter((b) => !b.disabled)).toHaveLength(2)
    const review = screen.getByRole("checkbox", { name: /package-testing.*cannot be chosen: Needs review/ })
    fireEvent.click(review)
    expect(review).not.toBeChecked()
    fireEvent.click(screen.getByRole("checkbox", { name: /contact/ }))
    fireEvent.click(screen.getByRole("button", { name: "Generate 1 page" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", { urls: [U("contact")] }))
    fireEvent.click(await screen.findByRole("button", { name: "Back" }))
    fireEvent.click(screen.getByRole("button", { name: "Not now" }))
    expect(screen.getByText(/Nothing was changed/)).toBeInTheDocument()
    expect(agentService.applySchemaTypes).not.toHaveBeenCalled()
  })

  const reviewPages = () => { const p = PAGES(); p[0] = page("policy", { outcome: "ready", taskId: "t1", plan: plan("policy") }); p[1] = page("contact", { outcome: "ready", taskId: "t2", plan: plan("contact") }, { recommended: ["ContactPage"] }); return p }
  test("before/after, an edit makes a new preview, and apply sends the exact versions shown", async () => {
    show(VIEW(reviewPages()))
    expect(await screen.findByText("Apply to your website?")).toBeInTheDocument()
    const first = screen.getAllByTestId("schema-preview")[0]
    expect(within(first).getByText("Before: Article")).toBeInTheDocument()
    expect(within(first).getByText("This item is removed from the page. The page keeps its WebPage item.")).toBeInTheDocument()
    fireEvent.change(within(first).getByRole("combobox"), { target: { value: "AboutPage" } })
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", { urls: [U("policy")], types: { [U("policy")]: "AboutPage" } }))
  })
  test("Apply selected sends only the ticked pages", async () => {
    show(VIEW(reviewPages()))
    fireEvent.click(await screen.findByRole("checkbox", { name: /Apply .*contact/ }))
    fireEvent.click(screen.getByRole("button", { name: "Apply selected (1)" }))
    await waitFor(() => expect(agentService.applySchemaTypes).toHaveBeenCalledWith("p1", "c1", [{ url: U("policy"), planId: "plan-policy", fingerprint: "fp-policy" }]))
  })
  test("a page that changed after approval says nothing was applied and asks again", async () => {
    const p = reviewPages(); p[0].outcome = "changed"
    show(VIEW(p))
    expect(await screen.findByText(/changed after your last approval, so nothing was applied/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Apply all (2)" })).toBeEnabled()
  })

  test("report: Fixed / Failed / Skipped with reasons, and Undo per page", async () => {
    apiService.rollbackAuthorSchemaFix.mockResolvedValue(ok({}))
    const p = PAGES()
    p[0] = page("policy", { outcome: "fixed", taskId: "t1", plan: plan("policy", { canUndo: true }) })
    p[1] = page("contact", { outcome: "failed", taskId: "t2", fixError: { code: "X", message: "WordPress refused the change." } })
    show(VIEW(p))
    const report = await screen.findByTestId("schema-report")
    for (const t of ["Fixed", "Failed", "Skipped", "WordPress refused the change.", "Blog list pages are manual for now."]) expect(within(report).getByText(t)).toBeInTheDocument()
    fireEvent.click(within(report).getByRole("button", { name: /Undo .*policy/ }))
    await waitFor(() => expect(apiService.rollbackAuthorSchemaFix).toHaveBeenCalledWith("t1", { issueKeys: ["invalid_schema_type"] }))
  })

  test.each([["connect", "Connect the Odito plugin"], ["update", "Update the Odito plugin"], ["allow", "Allow Odito to apply fixes"]])("plugin not usable (%s): the step and JSON-LD to copy, no generate or apply", async (action, title) => {
    const p = PAGES(); p[0].jsonLd = '{"@type":"WebPage"}'
    show(VIEW(p, { site: { state: action, ready: false, action, title, message: "Reason." } }))
    expect(await screen.findByRole("link", { name: title })).toHaveAttribute("href", "/app/settings/profile")
    expect(screen.getByText("Show JSON-LD to copy")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Generate all" })).toBeNull()
  })
})
