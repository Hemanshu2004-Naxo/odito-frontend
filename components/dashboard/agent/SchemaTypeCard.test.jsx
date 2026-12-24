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
const page = (slug, over = {}, c = {}) => ({ url: U(slug), state: "checked", error: null, check: check(c), jsonLd: null, taskId: null, chosenType: null, fixState: null, fixError: null, recheck: null, outcome: null, message: null, plan: null, preview: over.plan ? preview() : null, ...over })
const preview = (over = {}) => ({ nodes: [{ nodeId: "a", before: { "@type": "Article", headline: "Old" }, after: null }], code: "<script>{1}</script>", steps: ["Delete the Article schema."], note: null, sideEffect: null, service: null, ...over })
const plan = (slug, over = {}) => ({ id: `plan-${slug}`, fingerprint: `fp-${slug}`, pageStatus: "ready", changed: false, canUndo: false, ...over })
const VIEW = (pages, over = {}) => ({ id: "c1", issueCode: "invalid_schema_type", site: { state: "ready", ready: true }, job: { kind: "check", running: false, done: pages.length, total: pages.length }, editableTypes: ["WebPage", "AboutPage", "ContactPage", "CollectionPage"], pages, ...over })
const PAGES = () => [
  page("policy"), page("contact", {}, { label: "Contact page", recommended: ["ContactPage"] }),
  page("package-testing", {}, { label: "Service page", verdict: "needs_review", needsReview: true, confidence: "low", note: "Odito is not sure what this page is." }),
  page("blog", {}, { label: "Blog list", verdict: "manual", note: "WordPress builds this list." }),
]
const paste = { code: "<script>{}</script>", steps: ["Delete the Article schema.", "Copy the code below."] }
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

  test("table with every column, manual reason and the first question; needs your OK is not counted", async () => {
    show(VIEW(PAGES()))
    const table = await screen.findByRole("table")
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Page", "What it is", "Current", "Recommended", "Confidence", "Action"])
    expect(within(table).getByText("Needs review")).toBeInTheDocument()
    expect(within(table).getByText("WordPress builds this list.")).toBeInTheDocument()
    expect(screen.getByText("Shall I generate the correct schema for these 2 pages?")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Generate all" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", {}))
  })
  test("Generate in one row sends only that page", async () => {
    show(VIEW(PAGES()))
    fireEvent.click(await screen.findByRole("button", { name: "Generate schema for /contact/" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", { urls: [U("contact")] }))
  })

  const service = (slug, over = {}, c = {}) => page(slug, over, { label: "Service page", recommended: ["WebPage", "Service"], addsService: true, ...c })
  const SERVICE = { name: "SEO Services", description: "We improve your visibility.", serviceType: "SEO", areaServed: ["Houston", "Texas"] }
  test("older plugin: service pages can be generated; Update plugin replaces Apply for them only", async () => {
    show(VIEW([page("policy", { outcome: "ready", taskId: "t1", plan: plan("policy") }), service("seo", { needsUpdate: true, outcome: "draft", preview: preview({ service: SERVICE }) }), service("cloud", { needsUpdate: true })], { update: { pages: 2, message: "Needs Odito plugin 2.2.0 or newer." } }))
    expect(await screen.findByText("Update plugin for 2 pages")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Generate schema for /cloud/" })).toBeEnabled()
    const [first, second] = screen.getAllByTestId("schema-preview")
    expect(within(first).getByRole("button", { name: "Apply /policy/ to website" })).toBeEnabled()
    expect(within(second).getByRole("link", { name: "Update plugin to apply /seo/" })).toHaveAttribute("href", "/app/settings/profile")
    expect(within(second).queryByRole("button", { name: /^Apply/ })).toBeNull()
    expect(within(second).getByRole("button", { name: "Copy schema for /seo/" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Apply all (1)" })).toBeEnabled()
  })
  test("Edit: the owner's text is sent for that page and the new version is shown for approval", async () => {
    show(VIEW([service("seo", { outcome: "ready", edited: true, plan: plan("seo"), preview: preview({ service: SERVICE }) })]))
    fireEvent.click(await screen.findByRole("button", { name: "Edit /seo/" }))
    expect(screen.getByLabelText("Areas served (optional)")).toHaveValue("Houston, Texas")
    fireEvent.change(screen.getByLabelText("Service name"), { target: { value: "Local SEO" } })
    fireEvent.change(screen.getByLabelText("Areas served (optional)"), { target: { value: "Austin, , Dallas " } })
    fireEvent.click(screen.getByRole("button", { name: "Save and preview" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", { urls: [U("seo")], edits: { [U("seo")]: { ...SERVICE, name: "Local SEO", areaServed: ["Austin", "Dallas"] } } }))
  })
  test("a refused edit keeps what the owner typed and says why", async () => {
    show(VIEW([service("seo", { outcome: "ready", edited: true, plan: plan("seo"), preview: preview({ service: SERVICE }) })]))
    agentService.previewSchemaTypes.mockRejectedValue(new Error("Leave prices out of the description."))
    fireEvent.click(await screen.findByRole("button", { name: "Edit /seo/" }))
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "From $99" } })
    fireEvent.click(screen.getByRole("button", { name: "Save and preview" }))
    expect(await screen.findByText("Leave prices out of the description.")).toBeInTheDocument()
    expect(screen.getByLabelText("Description")).toHaveValue("From $99")
  })
  test("existing Service from another source: the owner chooses, nothing is assumed", async () => {
    show(VIEW([service("mine", { question: { kind: "existing", heading: null, answer: null } }, { verdict: "needs_answer", code: "existing_service" })]))
    expect(await screen.findByText("/mine/ already has a Service item")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Generate all" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Leave it as it is" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", { urls: [U("mine")], existing: { [U("mine")]: "keep" } }))
  })
  test("unclear service: asks for the name, fills nothing in, and sends the answer for that page only", async () => {
    show(VIEW([service("houston", { question: { kind: "name", heading: "Houston Local SEO", answer: null } }, { verdict: "needs_answer", note: "Unclear." })]))
    const input = await screen.findByLabelText("Which service is /houston/ about?")
    expect(input).toHaveValue("")
    expect(screen.getByRole("button", { name: "Generate schema" })).toBeDisabled()
    expect(screen.queryByText(/nothing Odito can change/)).toBeNull()
    fireEvent.change(input, { target: { value: "Software Development" } })
    fireEvent.click(screen.getByRole("button", { name: "Generate schema" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", { urls: [U("houston")], services: { [U("houston")]: "Software Development" } }))
  })
  test("service preview: the new Service item is shown as new, and WebPage + Service is the chosen type", async () => {
    show(VIEW([service("seo", { outcome: "ready", plan: plan("seo"), preview: preview({ nodes: [{ nodeId: "a", before: { "@type": "Article" }, after: null }, { nodeId: "s", before: null, after: { "@type": "Service", name: "SEO Services" } }] }) })]))
    expect(await screen.findByText("Before: not on the page")).toBeInTheDocument()
    expect(screen.getByText("After: Service")).toBeInTheDocument()
    expect(screen.getByRole("combobox")).toHaveDisplayValue("WebPage + Service")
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

  test("pages the plugin cannot write: Copy schema and steps in their row; correct pages are folded away", async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue() } })
    show(VIEW([page("policy", { paste }), page("blog", { paste }, { verdict: "manual", note: "WordPress builds this list." }), page("home", {}, { verdict: "correct" })]))
    expect(await screen.findAllByTestId("schema-copy")).toHaveLength(1)
    expect(screen.getByText("Delete the Article schema.")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Copy schema for /blog/" }))
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(paste.code))
    expect(screen.getByText("1 page already has the correct schema type")).toBeInTheDocument()
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3)
    expect(screen.queryByText("Add the schema yourself")).toBeNull()
  })
  test("needs your OK: prepared on its own, unticked and outside Apply all", async () => {
    show(VIEW(PAGES()))
    fireEvent.click(await screen.findByRole("button", { name: "Generate schema for /package-testing/" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", { urls: [U("package-testing")] }))
    cleanup()
    const p = reviewPages(); p[2] = { ...p[2], preview: preview(), outcome: "ready", taskId: "t3", plan: plan("package-testing") }
    show(VIEW(p))
    expect(await screen.findByRole("button", { name: "Apply all (2)" })).toBeEnabled()
    const box = screen.getByRole("checkbox", { name: "Select /package-testing/" })
    expect(box).not.toBeChecked()
    fireEvent.click(box)
    fireEvent.click(screen.getByRole("button", { name: "Apply selected (3)" }))
    await waitFor(() => expect(agentService.applySchemaTypes.mock.calls[0][2].map((x) => x.url)).toContain(U("package-testing")))
  })
  test("a page that could not be read can be tried again", async () => {
    show(VIEW([page("policy"), page("b", { state: "failed", check: null, error: { code: "X", message: "Could not read." } })]))
    agentService.retrySchemaTypeCheck.mockResolvedValue(ok(VIEW(PAGES())))
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }))
    await waitFor(() => expect(agentService.retrySchemaTypeCheck).toHaveBeenCalled())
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
    fireEvent.click(await screen.findByRole("checkbox", { name: /Select .*contact/ }))
    fireEvent.click(screen.getByRole("button", { name: "Apply selected (1)" }))
    await waitFor(() => expect(agentService.applySchemaTypes).toHaveBeenCalledWith("p1", "c1", [{ url: U("policy"), planId: "plan-policy", fingerprint: "fp-policy" }]))
  })
  test("Apply to website sends that page only", async () => {
    show(VIEW(reviewPages()))
    fireEvent.click(await screen.findByRole("button", { name: "Apply /contact/ to website" }))
    await waitFor(() => expect(agentService.applySchemaTypes).toHaveBeenCalledWith("p1", "c1", [{ url: U("contact"), planId: "plan-contact", fingerprint: "fp-contact" }]))
  })
  test("a page that changed after approval says nothing was applied and asks again", async () => {
    const p = reviewPages(); p[0].outcome = "changed"
    show(VIEW(p))
    expect(await screen.findByText(/changed after your last approval, so nothing was applied/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Apply all (2)" })).toBeEnabled()
  })

  const fixedPage = (slug) => page(slug, { outcome: "fixed", taskId: "t1", plan: plan(slug, { canUndo: true }) })
  const later = (view) => { agentService.getSchemaTypeCheck.mockResolvedValue(ok(view)); return ok(view) }

  test("after a fix: fixed pages leave the table, every other page keeps its action, and Undo stays per page", async () => {
    apiService.rollbackAuthorSchemaFix.mockResolvedValue(ok({}))
    const p = PAGES()
    p[0] = fixedPage("policy")
    p[1] = page("contact", { outcome: "failed", taskId: "t2", fixError: { code: "X", message: "WordPress refused the change." } })
    show(VIEW(p))
    const table = await screen.findByRole("table")
    expect(within(table).queryByText("/policy/")).toBeNull()
    expect(within(table).getByText("WordPress refused the change.")).toBeInTheDocument()
    expect(within(table).getByRole("button", { name: "Generate schema for /contact/" })).toBeEnabled()
    const fixed = screen.getByTestId("schema-fixed")
    expect(fixed).not.toHaveAttribute("open")
    expect(within(fixed).getByText("1 page fixed and checked on your live site")).toBeInTheDocument()
    fireEvent.click(within(fixed).getByText("Undo"))
    await waitFor(() => expect(apiService.rollbackAuthorSchemaFix).toHaveBeenCalledWith("t1", { issueKeys: ["invalid_schema_type"] }))
  })
  test("last pages after a fix: a needs-review page is generated, shown and applied on its own", async () => {
    const review = (over) => page("package-testing", over, { verdict: "needs_review", needsReview: true, confidence: "low" })
    show(VIEW([fixedPage("policy"), review()]))
    const button = await screen.findByRole("button", { name: "Generate schema for /package-testing/" })
    agentService.previewSchemaTypes.mockImplementation(async () => later(VIEW([fixedPage("policy"), review({ outcome: "ready", taskId: "t9", plan: plan("package-testing") })])))
    fireEvent.click(button)
    const item = await screen.findByTestId("schema-preview")
    expect(agentService.previewSchemaTypes).toHaveBeenCalledWith("p1", "c1", { urls: [U("package-testing")] })
    expect(screen.queryByRole("button", { name: /^Apply all/ })).toBeNull()
    agentService.applySchemaTypes.mockImplementation(async () => later(VIEW([fixedPage("policy"), fixedPage("package-testing")])))
    fireEvent.click(within(item).getByRole("button", { name: "Apply /package-testing/ to website" }))
    expect(await screen.findByText("2 pages fixed and checked on your live site")).toBeInTheDocument()
    expect(screen.getByTestId("schema-fixed")).toHaveAttribute("open")
    expect(screen.queryByRole("table")).toBeNull()
  })
  test("a Service that was left out is never promised, before or after applying", async () => {
    const p = (over) => page("package-testing", over, { recommended: ["WebPage", "Service"], verdict: "needs_review", needsReview: true })
    show(VIEW([p({ outcome: "ready", taskId: "t9", plan: plan("package-testing") })]))
    expect(within(await screen.findByRole("table")).queryByText("WebPage + Service")).toBeNull()
    cleanup()
    show(VIEW([p({ outcome: "fixed", taskId: "t9", plan: plan("package-testing", { canUndo: true }) })]))
    expect(await screen.findByText("Now WebPage. Checked on your live page.")).toBeInTheDocument()
  })
  test("answered question: shows it is generating, then takes the owner to the before/after", async () => {
    const q = (over) => service("houston", { question: { kind: "name", heading: "Houston Local SEO", answer: null }, ...over }, { verdict: "needs_answer" })
    show(VIEW([fixedPage("policy"), q()]))
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "Houston Local SEO Services" } })
    const running = VIEW([fixedPage("policy"), q({ fixState: "queued" })], { job: { kind: "preview", running: true, done: 0, total: 1 } })
    agentService.previewSchemaTypes.mockResolvedValue(ok(running))
    agentService.getSchemaTypeCheck.mockResolvedValue(ok(VIEW([fixedPage("policy"), q({ outcome: "ready", taskId: "t3", plan: plan("houston") })])))
    fireEvent.click(screen.getByRole("button", { name: "Generate schema" }))
    expect(await screen.findByRole("button", { name: "Generating…" })).toBeDisabled()
    expect(screen.getByText("Preparing 1 of 1 page")).toBeInTheDocument()
    expect(await screen.findByRole("button", { name: "Apply /houston/ to website" }, { timeout: 4000 })).toBeEnabled()
    expect(screen.getByRole("heading", { name: "Before and after" })).toHaveFocus()
  })

  test.each([["connect", "Connect plugin"], ["update", "Update plugin"], ["allow", "Allow fixes"]])("plugin not usable (%s): generate and copy work, and the exact step replaces Apply", async (action, title) => {
    const site = { state: action, ready: false, action, title, message: "Reason." }
    show(VIEW(PAGES(), { site }))
    fireEvent.click(await screen.findByRole("button", { name: "Generate all" }))
    await waitFor(() => expect(agentService.previewSchemaTypes).toHaveBeenCalled())
    cleanup()
    show(VIEW([page("policy", { outcome: "draft", preview: preview() })], { site }))
    const item = await screen.findByTestId("schema-preview")
    expect(within(item).getByRole("link", { name: `${title} to apply /policy/` })).toHaveAttribute("href", "/app/settings/profile")
    expect(within(item).getByRole("button", { name: "Copy schema for /policy/" })).toBeEnabled()
    expect(screen.queryByRole("button", { name: /^Apply/ })).toBeNull()
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument()
  })
  test("plugin not answering: Check again replaces Apply", async () => {
    show(VIEW([page("policy", { outcome: "ready", taskId: "t1", plan: plan("policy") })], { site: { state: "unreachable", ready: false, action: "retry", title: "Plugin not answering", message: "No answer." } }))
    fireEvent.click(await screen.findByRole("button", { name: "Check again: /policy/" }))
    await waitFor(() => expect(agentService.getSchemaTypeCheck).toHaveBeenCalledWith("p1", "c1", { refresh: true }))
  })
})
