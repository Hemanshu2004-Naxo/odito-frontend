import { describe, test, expect, vi, beforeEach } from "vitest"
import "@testing-library/jest-dom/vitest"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import AuthorSchemaFixPanel from "./AuthorSchemaFixPanel"
import { getAuthorFixModel, schemaChangesOf, describeAuthorFixError, fixTitleOf } from "./authorSchemaFix"
import apiService from "@/lib/apiService"

vi.mock("@/lib/apiService", () => ({
  default: {
    getAuthorSchemaFix: vi.fn(), previewAuthorSchemaFix: vi.fn(), approveAuthorSchemaFix: vi.fn(), applyAuthorSchemaFix: vi.fn(),
    reverifyAuthorSchemaFix: vi.fn(), rollbackAuthorSchemaFix: vi.fn(), getAuthorProfile: vi.fn(), saveAuthorProfile: vi.fn(),
    uploadAuthorPhoto: vi.fn(), setAuthorBox: vi.fn(),
  },
}))

const FP = "f".repeat(64)
const respond = (data) => ({ success: true, data })
const apiError = (over) => Object.assign(new Error(over.message || "failed"), over)

const headingOps = (n) => Array.from({ length: n }, (_, i) => ({ op: "heading.retag", adapter: "gutenberg_heading", text: `H${i}`, from: 4, to: 3 }))
const plan = (over = {}) => ({
  id: "plan-1", status: "previewed", fingerprint: FP, pageUrl: "https://site.test/post/", seoPlugin: "rank_math", builder: "gutenberg",
  // the server's one page status (fixPlanService.pageStatusOf): this plan has 3 concrete writes
  pageStatus: "ready", pageStatusReason: null, changeCount: 3,
  approval: { required: false, reasons: [] },
  issues: [
    { key: "heading_hierarchy_skipped", status: "auto_fix", reasons: ["H2 is followed by H4."], notes: [], ops: headingOps(2) },
    { key: "article_schema", status: "auto_fix", reasons: ["The Article has no author."], notes: [], ops: [{ op: "schema_evidence.update", entity: "article", node_id: "https://site.test/post/#article", fields: { author: { "@id": "https://site.test/#/schema/person/1" } } }] },
    { key: "author_name_bio", status: "needs_input", reasons: ['The author name "admin" is a placeholder, not a real name.'], notes: [], ops: [
      { op: "author_meta.request", author_user_id: 1, fields: ["display_name", "bio"] },
      { op: "author_box.enable_offer", author_user_id: 1, requires: ["display_name", "bio"], preview: { name: "admin", bio: "", image: null } },
    ] },
    { key: "multiple_h1_tags", status: "manual_required", reasons: ["The theme prints a second H1."], notes: [], ops: [{ op: "manual.instruction", code: "theme_h1", text: "Change the site title in your theme header from H1 to a paragraph." }] },
    { key: "author_photo", status: "false_positive", reasons: [], notes: [], ops: [] },
    { key: "invalid_schema_type", status: "not_applicable", reasons: [], notes: [], ops: [] },
  ],
  results: [],
  outline: { before: [{ level: 2, text: "A" }, { level: 4, text: "H0" }, { level: 4, text: "H1" }], after: [{ level: 2, text: "A", changed: false }, { level: 3, text: "H0", changed: true, issueKey: "heading_hierarchy_skipped" }, { level: 3, text: "H1", changed: true, issueKey: "heading_hierarchy_skipped" }], changes: 2 },
  verification: null,
  job: { kind: "preview", state: "done" },
  ...over,
})

function renderPanel(task = { _id: "task-1", issueKey: "heading_hierarchy_skipped" }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={qc}><AuthorSchemaFixPanel projectId="p1" task={task} /></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  apiService.getAuthorProfile.mockResolvedValue(respond({ authors: [], topicSuggestions: [], siteName: "Site" }))
})

describe("page status (one status from the server)", () => {
  const NOTHING = { issues: [{ key: "article_schema", status: "not_applicable", reasons: ["Not an article page."], notes: [], ops: [] }], outline: null }

  test("the badge says Ready to apply only for a ready page with concrete changes; the Apply control follows it", () => {
    const ready = getAuthorFixModel(plan())
    expect([ready.planLabel.label, ready.canApply]).toEqual(["Ready to apply", true])
    const none = getAuthorFixModel(plan({ ...NOTHING, pageStatus: "no_changes", pageStatusReason: "Not an article page.", changeCount: 0 }))
    expect([none.planLabel.label, none.canApply, none.noChanges]).toEqual(["No changes needed", false, { reason: "Not an article page." }])
    const input = getAuthorFixModel(plan({ pageStatus: "needs_input", changeCount: 0 }))
    expect([input.planLabel.label, input.canApply]).toEqual(["Needs your input", false])
    const manual = getAuthorFixModel(plan({ pageStatus: "manual", pageStatusReason: "Several H1s come from the theme template.", changeCount: 0 }))
    expect([manual.planLabel.label, manual.canApply]).toEqual(["Manual fix", false])
    // a plan from an older server (no pageStatus) never claims "Ready to apply" and cannot be applied
    const old = getAuthorFixModel(plan({ pageStatus: undefined }))
    expect([old.planLabel.label, old.canApply]).toEqual(["Previewed", false])
    // "Detected: Rank Math" is context only
    expect(none.setup).toBe("Rank Math · the block editor")
  })

  test("a checked page with nothing to change: No changes needed with the reason, no approval, Preview again", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ ...NOTHING, pageStatus: "no_changes", pageStatusReason: "Not an article page: Article schema does not apply.", changeCount: 0 }) }))
    renderPanel({ _id: "task-1", issueKey: "article_schema" })
    expect(await screen.findByTestId("author-fix-no-changes")).toHaveTextContent("Not an article page: Article schema does not apply.")
    expect(screen.getByTestId("author-fix-lifecycle")).toHaveTextContent("No changes needed")
    expect(screen.queryByText("Ready to apply")).toBeNull()
    expect(screen.queryByTestId("author-fix-approval")).toBeNull()
    expect(screen.getByTestId("author-fix-preview-again")).toHaveTextContent("Preview again")
  })

  test("a page never previewed: Not checked yet, no badge, a Preview button", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: null }))
    renderPanel({ _id: "task-1", issueKey: "article_schema" })
    const empty = await screen.findByTestId("author-fix-empty")
    expect(empty).toHaveTextContent("Not checked yet")
    expect(within(empty).getByRole("button", { name: "Preview" })).toBeInTheDocument()
    expect(screen.queryByTestId("author-fix-lifecycle")).toBeNull()
  })
})

describe("card title follows the issue", () => {
  test("headings, author details, page schema", () => {
    expect(fixTitleOf("heading_hierarchy_skipped")).toBe("Fix via WordPress: headings")
    expect(fixTitleOf("multiple_h1_tags")).toBe("Fix via WordPress: headings")
    expect(fixTitleOf("author_photo")).toBe("Fix via WordPress: author details")
    expect(fixTitleOf("article_schema")).toBe("Fix via WordPress: page schema")
    expect(fixTitleOf(undefined)).toBe("Fix via WordPress: author & schema")
  })
})

describe("model", () => {
  test("statuses: the plan decides before apply, the result after; rollback offered only for written fixes", () => {
    const m = getAuthorFixModel(plan({ status: "verifying", results: [
      { issueKey: "heading_hierarchy_skipped", status: "verified", message: "Verified on a fresh crawl." },
      { issueKey: "article_schema", status: "rolled_back", message: "Rolled back automatically: the audit still fails.", autoRolledBack: true },
    ] }))
    const by = Object.fromEntries(m.issues.map((i) => [i.key, i]))
    expect(by.heading_hierarchy_skipped.display.label).toBe("Fixed")
    expect(by.heading_hierarchy_skipped.canRollback).toBe(true)
    expect(by.article_schema.display.label).toBe("Rolled back automatically")
    expect(by.article_schema.canRollback).toBe(false)
    expect(by.author_name_bio.display.label).toBe("Needs your input")
    expect(by.multiple_h1_tags.display.label).toBe("Manual")
    expect(by.author_photo.display.label).toBe("False positive")
    expect(m.canApply).toBe(false)
    expect(m.canReverify).toBe(true)
  })

  test("schema changes read as plain words; Bridge-update errors say what to do", () => {
    expect(schemaChangesOf([{ op: "jsonld.set_type", node_id: "x", from: ["AboutPage"], to: "WebPage" }])[0].title).toBe("Changes the page type from AboutPage to WebPage")
    const person = schemaChangesOf([{ op: "schema_evidence.update", entity: "person", create: true, node_id: "p", fields: { name: "Priya Sharma", jobTitle: "SEO Lead" } }])[0]
    expect(person.title).toBe("Adds Author (Person: Priya Sharma)")
    expect(person.fields).toEqual([{ field: "name", value: "Priya Sharma" }, { field: "job title", value: "SEO Lead" }])
    expect(describeAuthorFixError(apiError({ code: "BRIDGE_UPDATE_REQUIRED", message: "Update the Odito SEO Bridge plugin to version 1.10.0" })).updatePlugin).toBe(true)
  })
})

describe("panel", () => {
  test("no plan yet: an empty state with one clear action that starts the preview", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: null }))
    apiService.previewAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ status: "planning", job: { kind: "preview", state: "running" } }) }))
    renderPanel()
    const empty = await screen.findByTestId("author-fix-empty")
    fireEvent.click(within(empty).getByRole("button", { name: "Preview" }))
    await waitFor(() => expect(apiService.previewAuthorSchemaFix).toHaveBeenCalledWith("task-1"))
  })

  test("a running crawl is announced and nothing can be applied meanwhile", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ status: "planning", issues: [], job: { kind: "preview", state: "running" } }) }))
    renderPanel()
    expect(await screen.findByTestId("author-fix-running")).toHaveTextContent("Reading your page and planning the fixes")
    expect(screen.queryByTestId("author-fix-approval")).not.toBeInTheDocument()
  })

  test("the plan: per-issue status and reason, the task's issue first, outline before/after, manual steps, needs-input, schema summary", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan() }))
    renderPanel()
    const first = await screen.findByTestId("author-fix-issue-heading_hierarchy_skipped")
    expect(first.parentElement.firstChild).toBe(first)
    expect(screen.getByTestId("author-fix-status-heading_hierarchy_skipped")).toHaveTextContent("Ready to fix")
    // the changes sit in a dropdown, closed until the owner opens it
    expect(screen.queryByTestId("author-fix-outline-heading_hierarchy_skipped")).not.toBeInTheDocument()
    const toggle = screen.getByTestId("author-fix-changes-toggle-heading_hierarchy_skipped")
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(toggle).toHaveTextContent("2 heading level changes")
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByTestId("author-fix-outline-heading_hierarchy_skipped")).toHaveTextContent("2 changes")
    fireEvent.click(screen.getByTestId("author-fix-changes-toggle-article_schema"))
    expect(screen.getByTestId("author-fix-manual-multiple_h1_tags")).toHaveTextContent("Change the site title in your theme header")
    expect(screen.getByTestId("author-fix-issue-author_name_bio")).toHaveTextContent("Odito needs the author's real name, short bio.")
    expect(screen.getByTestId("author-fix-issue-article_schema")).toHaveTextContent("Updates Article")
    expect(screen.getByTestId("author-fix-quiet")).toHaveTextContent("Schema type doesn't match page (not applicable)")
    expect(screen.getByTestId("author-box-offer")).toHaveTextContent("Complete the author profile first")
    expect(screen.getByRole("switch", { name: /author box/i })).toBeDisabled()
  })

  test("a removed schema item shows what is removed, inside the dropdown", async () => {
    const removeIssue = { key: "invalid_schema_type", status: "auto_fix", reasons: ["Page-level Article not valid for this page type."], notes: [], ops: [
      { op: "jsonld.remove_node", node_id: "https://site.test/ai/#richSnippet", types: ["Article"], preview: { headline: "AI Automation Services", datePublished: "2025-01-02" } },
    ] }
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ issues: [removeIssue], outline: null }) }))
    renderPanel({ _id: "task-1", issueKey: "invalid_schema_type" })
    const toggle = await screen.findByTestId("author-fix-changes-toggle-invalid_schema_type")
    expect(toggle).toHaveTextContent("1 schema change")
    fireEvent.click(toggle)
    const panel = screen.getByTestId("author-fix-changes-invalid_schema_type")
    expect(panel).toHaveTextContent("Removes a Article item")
    expect(panel).toHaveTextContent("https://site.test/ai/#richSnippet")
    expect(panel).toHaveTextContent("headline: AI Automation Services")
  })

  test("current vs recommended schema: per item, removal explained, whole page graph on request", async () => {
    const article = { "@type": "Article", "@id": "https://site.test/ai/#richSnippet", headline: "AI Automation Services" }
    const webpage = { "@type": "WebPage", "@id": "https://site.test/ai/#webpage" }
    const removeIssue = { key: "invalid_schema_type", status: "auto_fix", reasons: [], notes: [], ops: [{ op: "jsonld.remove_node", node_id: article["@id"], types: ["Article"] }] }
    const schema = { before: [webpage, article], after: [webpage], byIssue: { invalid_schema_type: [{ nodeId: article["@id"], before: article, after: null }] } }
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ issues: [removeIssue], outline: null, schema }) }))
    renderPanel({ _id: "task-1", issueKey: "invalid_schema_type" })
    fireEvent.click(await screen.findByTestId("author-fix-changes-toggle-invalid_schema_type"))
    expect(screen.getByRole("tab", { name: "Recommended" })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByTestId("author-fix-schema-removed-invalid_schema_type")).toHaveTextContent("this item is removed")
    fireEvent.click(screen.getByRole("tab", { name: "Current" }))
    expect(screen.getByTestId("author-fix-schema-json-invalid_schema_type")).toHaveTextContent('"headline": "AI Automation Services"')
    fireEvent.click(screen.getByRole("tab", { name: "Recommended" }))
    fireEvent.click(screen.getByRole("checkbox", { name: "Whole page schema" }))
    const json = screen.getByTestId("author-fix-schema-json-invalid_schema_type")
    expect(json).toHaveTextContent('"@id": "https://site.test/ai/#webpage"')
    expect(json).not.toHaveTextContent("richSnippet")
  })

  test("after apply: confirmed on the live page read -> Applied, no crawl wording, crawl check only on request", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({
      status: "verified",
      verification: { checkedAt: "2026-12-12T11:45:07.000Z", attempts: 0, maxRetries: 3, nextRetryAt: null },
      results: [
        { issueKey: "heading_hierarchy_skipped", status: "verified", checkedBy: "live_read", message: "Applied. Odito read your live page back and the change is there." },
        { issueKey: "article_schema", status: "verified", checkedBy: "live_read", message: "Applied. Odito read your live page back and the change is there." },
      ],
    }) }))
    renderPanel()
    expect(await screen.findByTestId("author-fix-lifecycle")).toHaveTextContent("Applied")
    expect(screen.getByTestId("author-fix-status-heading_hierarchy_skipped")).toHaveTextContent("Applied")
    expect(screen.getByTestId("author-fix-applied-note")).toHaveTextContent("does not crawl the page again")
    expect(screen.queryByText(/Last checked/)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Run an audit check now (crawls the page)" })).toBeInTheDocument()
    expect(apiService.reverifyAuthorSchemaFix).not.toHaveBeenCalled()
  })

  test("apply is never silent: without the tick the click focuses the approval; with it, the version on screen is approved, then applied", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan() }))
    apiService.approveAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ status: "approved" }) }))
    apiService.applyAuthorSchemaFix.mockResolvedValue(respond({ code: "VERIFYING", plan: plan({ status: "verifying" }) }))
    renderPanel()
    const card = await screen.findByTestId("author-fix-approval")
    const button = within(card).getByRole("button", { name: "Approve and apply 2 fixes" })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    expect(apiService.applyAuthorSchemaFix).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(within(card).getByRole("checkbox"))
    fireEvent.click(within(card).getByRole("checkbox"))
    fireEvent.click(button)
    await waitFor(() => expect(apiService.applyAuthorSchemaFix).toHaveBeenCalledWith("task-1", { planId: "plan-1" }))
    expect(apiService.approveAuthorSchemaFix).toHaveBeenCalledWith("task-1", { planId: "plan-1", fingerprint: FP })
  })

  test("a plan waiting for approval (more than 5 headings): approve with the fingerprint on screen, then apply", async () => {
    const big = plan({ status: "awaiting_approval", approval: { required: true, reasons: ["large_heading_change"] } })
    big.issues[0] = { ...big.issues[0], status: "approval_required", approval: { reason: "large_heading_change", headings_changed: 6 }, ops: headingOps(6) }
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: big }))
    apiService.approveAuthorSchemaFix.mockResolvedValue(respond({ plan: { ...big, status: "approved" } }))
    apiService.applyAuthorSchemaFix.mockResolvedValue(respond({ code: "VERIFYING", plan: plan({ status: "verifying" }) }))
    renderPanel()
    const card = await screen.findByTestId("author-fix-approval")
    expect(screen.getByTestId("author-fix-issue-heading_hierarchy_skipped")).toHaveTextContent("6 headings change on this page")
    fireEvent.click(within(card).getByRole("checkbox"))
    fireEvent.click(within(card).getByRole("button", { name: "Approve and apply 2 fixes" }))
    await waitFor(() => expect(apiService.applyAuthorSchemaFix).toHaveBeenCalled())
    expect(apiService.approveAuthorSchemaFix).toHaveBeenCalledWith("task-1", { planId: "plan-1", fingerprint: FP })
  })

  test("roll back one fix: a dialog names the issue; Cancel changes nothing; confirming rolls back only that issue", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ status: "verified", results: [{ issueKey: "heading_hierarchy_skipped", status: "verified", message: "Verified." }, { issueKey: "article_schema", status: "verified", message: "Verified." }] }) }))
    apiService.rollbackAuthorSchemaFix.mockResolvedValue(respond({ results: [], plan: plan({ status: "partially_verified" }) }))
    renderPanel()
    const card = await screen.findByTestId("author-fix-issue-heading_hierarchy_skipped")
    fireEvent.click(within(card).getByRole("button", { name: "Roll back this fix" }))
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent('Roll back "Skipped heading levels"?')
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
    expect(apiService.rollbackAuthorSchemaFix).not.toHaveBeenCalled()
    fireEvent.click(within(card).getByRole("button", { name: "Roll back this fix" }))
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Roll back fix" }))
    await waitFor(() => expect(apiService.rollbackAuthorSchemaFix).toHaveBeenCalledWith("task-1", { issueKeys: ["heading_hierarchy_skipped"], all: undefined }))
  })

  test("roll back all and check again are offered after apply; a scheduled re-check is explained", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({
      status: "verifying", results: [{ issueKey: "heading_hierarchy_skipped", status: "verify_pending", message: "Not checked yet." }],
      verification: { attempts: 1, maxRetries: 3, nextRetryAt: "2026-12-11T12:30:00Z", lastError: { code: "CRAWL_TIMEOUT", message: "The fresh crawl of the page did not finish in time" } },
    }) }))
    apiService.rollbackAuthorSchemaFix.mockResolvedValue(respond({ results: [], plan: plan({ status: "rolled_back" }) }))
    renderPanel()
    const box = await screen.findByTestId("author-fix-verification")
    expect(screen.getByTestId("author-fix-retry")).toHaveTextContent("attempt 2 of 4")
    expect(screen.getByTestId("author-fix-status-heading_hierarchy_skipped")).toHaveTextContent("Check pending")
    fireEvent.click(within(box).getByRole("button", { name: "Roll back all fixes" }))
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent("Roll back every fix Odito made on /post/?")
    fireEvent.click(within(dialog).getByRole("button", { name: "Roll back all fixes" }))
    await waitFor(() => expect(apiService.rollbackAuthorSchemaFix).toHaveBeenCalledWith("task-1", { issueKeys: undefined, all: true }))
  })

  test("a failed preview job says why and offers to start again", async () => {
    apiService.getAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ status: "preview_failed", issues: [], job: { kind: "preview", state: "failed", error: { code: "CRAWL_TIMEOUT", message: "x" } } }) }))
    apiService.previewAuthorSchemaFix.mockResolvedValue(respond({ plan: plan({ status: "planning" }) }))
    renderPanel()
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("The crawl took too long")
    fireEvent.click(within(alert).getByRole("button", { name: "Preview again" }))
    await waitFor(() => expect(apiService.previewAuthorSchemaFix).toHaveBeenCalled())
  })
})
