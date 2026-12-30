import { describe, test, expect, vi, beforeEach } from "vitest"
import "@testing-library/jest-dom/vitest"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import WixProviderRow from "./WixProviderRow"

// jsdom has no ResizeObserver (the Radix checkbox measures itself).
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }

/**
 * The Wix row with the REAL query hooks (useWix / useAgent) against mocked apiService + agentService: connect, Test
 * Connection's matched URL, the live values, the edit -> approval card (old and new title + description), and each
 * outcome reported on its own (live and verified, verification delay, draft-only save, permission error).
 */
const PROJECT = "project-1"
const HOME = "https://www.vibrant.example"
const KEY = "IST.secret-wix-key-0123456789abcdefABCD"

vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProjectId: PROJECT }) }))
vi.mock("@/lib/socketService", () => ({ default: { on: vi.fn(), off: vi.fn(), connect: vi.fn() }, ConnectionState: { CONNECTED: "connected" } }))

const api = vi.hoisted(() => ({
  getWixStatus: vi.fn(), connectWix: vi.fn(), testWixConnection: vi.fn(), disconnectWix: vi.fn(),
  getWixHomepageSeo: vi.fn(), proposeWixHomepageSeo: vi.fn(), recheckWixChange: vi.fn(),
}))
vi.mock("@/lib/apiService", () => ({ default: api }))
const agent = vi.hoisted(() => ({ getChange: vi.fn(), approveChange: vi.fn(), rejectChange: vi.fn(), undoChange: vi.fn() }))
vi.mock("@/services/agentService", () => ({ default: agent, agentService: agent }))

const CONNECTED = {
  connected: true, saved: true, status: "connected", siteId: "1a2b3c4d-1234-5678-9abc-1234567890ab", apiKeyLast4: "ABCD",
  siteUrl: HOME, homepage: { itemId: "c1dmp", url: HOME, evidence: [`Wix reports page c1dmp's canonical URL as ${HOME}.`] }, staticPageCount: 6,
  lastTestedAt: "2026-12-04T10:00:00Z",
}
const SEO = {
  homepage: { itemId: "c1dmp", url: HOME },
  live: { title: "Home | Vibrant Online Store", description: "Shop bright, sustainable homeware." },
  draft: { title: "Home | Vibrant Online Store", description: "Shop bright, sustainable homeware." },
  source: { title: "inherited", description: "inherited" },
  hasOverride: true, overrideCount: 2,
  reconcile: { safe: true, conflicts: [], explanation: null },
  openChangeId: null, lastChangeId: null,
  indexing: {
    live: { canonical: HOME, robots: "index, follow, max-image-preview:large", xRobotsTag: null, noindex: false, nofollow: false, metaNoindex: false, metaNofollow: false },
    saved: { canonical: HOME, canonicalSource: "inherited", robots: "index, follow, max-image-preview:large", robotsSource: "inherited", noindex: false, nofollow: false },
    notes: [{ code: "ROBOTS_INHERITED", text: "The robots setting comes from the site's defaults in Wix." }],
  },
}
const NEW = { title: "Vibrant Online Store | Bright Homeware", description: "Colourful, sustainable homeware shipped fast." }
const change = (over = {}) => ({
  id: "chg1", tool: "wix_homepage_seo", status: "proposed", target: { type: "page", id: "c1dmp", url: HOME, field: "seo_tags" },
  before: { ...SEO.live, hasOverride: true, tags: [] }, after: { ...NEW, hasOverride: true, tags: [] },
  review: { humanRequired: false }, reason: "Edited in Odito.", verification: {}, rollback: {}, reapply: {}, error: null, ...over,
})

function renderRow() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}><ul><WixProviderRow /></ul></QueryClientProvider>)
}

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset())
  Object.values(agent).forEach((f) => f.mockReset())
  api.getWixStatus.mockResolvedValue({ data: CONNECTED })
  api.getWixHomepageSeo.mockResolvedValue({ data: SEO })
})

async function openEditor() {
  renderRow()
  await screen.findByTestId("wix-matched-homepage")
  fireEvent.click(screen.getByRole("button", { name: "Show Wix homepage SEO" }))
  await screen.findByTestId("wix-homepage-seo")
}

describe("WixProviderRow", () => {
  test("not connected: Connect Wix saves Site ID + key, runs Test Connection, and never shows the key", async () => {
    api.getWixStatus.mockResolvedValueOnce({ data: { connected: false, status: "not_connected" } })
    api.connectWix.mockResolvedValue({ data: { ...CONNECTED, status: "not_tested", homepage: null } })
    api.testWixConnection.mockResolvedValue({ data: CONNECTED })
    renderRow()
    fireEvent.click(await screen.findByRole("button", { name: "Connect Wix" }))
    fireEvent.change(screen.getByLabelText("Wix Site ID"), { target: { value: ` ${CONNECTED.siteId} ` } })
    fireEvent.change(screen.getByLabelText("Wix API Key"), { target: { value: KEY } })
    expect(screen.getByLabelText("Wix API Key")).toHaveAttribute("type", "password")
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(api.connectWix).toHaveBeenCalledWith(PROJECT, { siteId: CONNECTED.siteId, apiKey: KEY }))
    await waitFor(() => expect(api.testWixConnection).toHaveBeenCalledWith(PROJECT))
    expect(await screen.findByText("••••ABCD")).toBeInTheDocument()
    expect(document.body.textContent).not.toContain(KEY)
  })

  test("Test Connection result: the matched homepage URL, the Wix page id and why it matched", async () => {
    renderRow()
    const match = await screen.findByTestId("wix-matched-homepage")
    expect(within(match).getByRole("link", { name: /vibrant\.example/ })).toHaveAttribute("href", HOME)
    expect(match).toHaveTextContent("c1dmp")
    expect(match).toHaveTextContent("6 pages found in Wix")
    expect(match).toHaveTextContent("canonical URL")
  })

  test("a failed Test Connection shows the permission error", async () => {
    api.testWixConnection.mockRejectedValue(Object.assign(new Error('The Wix API key is valid but does not have permission for this. In the Wix API Keys Manager, give the key the "Manage SEO Settings" permission.'), { code: "WIX_PERMISSION_DENIED", status: 403 }))
    renderRow()
    fireEvent.click(await screen.findByRole("button", { name: "Test Connection" }))
    expect(await screen.findByText(/does not have permission/)).toBeInTheDocument()
  })

  test("shows the live title and description, then edit -> Review change -> approval card with old and new values", async () => {
    api.proposeWixHomepageSeo.mockResolvedValue({ data: change(), created: true })
    agent.getChange.mockResolvedValue({ data: change() })
    await openEditor()
    expect(screen.getByTestId("wix-live-title")).toHaveTextContent("Home | Vibrant Online Store")
    expect(screen.getByTestId("wix-live-description")).toHaveTextContent("Shop bright, sustainable homeware.")
    const review = screen.getByRole("button", { name: "Review change" })
    expect(review).toBeDisabled() // nothing edited yet
    fireEvent.change(screen.getByLabelText("New SEO title"), { target: { value: NEW.title } })
    fireEvent.change(screen.getByLabelText("New meta description"), { target: { value: NEW.description } })
    fireEvent.click(review)
    await waitFor(() => expect(api.proposeWixHomepageSeo).toHaveBeenCalledWith(PROJECT, NEW))
    const values = await screen.findByTestId("wix-approval-values")
    expect(values).toHaveTextContent("SEO title now")
    expect(values).toHaveTextContent("Home | Vibrant Online Store")
    expect(values).toHaveTextContent(NEW.title)
    expect(values).toHaveTextContent("Shop bright, sustainable homeware.")
    expect(values).toHaveTextContent(NEW.description)
  })

  test("approve -> Live and verified", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, openChangeId: "chg1" } })
    agent.getChange.mockResolvedValueOnce({ data: change() }).mockResolvedValue({ data: change({ status: "verified", verification: { ok: true, live: { ok: true, state: "live" } } }) })
    agent.approveChange.mockResolvedValue({ data: change({ status: "verified" }) })
    await openEditor()
    fireEvent.click(await screen.findByRole("button", { name: "Approve and apply" }))
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent("Publish this title and description on your Wix homepage?")
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve and apply" }))
    await waitFor(() => expect(agent.approveChange).toHaveBeenCalledWith(PROJECT, "chg1"))
    expect(await screen.findByText(/Live and verified: the public homepage shows the new title and meta description/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Undo/ })).toBeInTheDocument()
  })

  test("verification delay, draft-only save and permission error are each reported on their own", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, lastChangeId: "chg1" } })
    agent.getChange.mockResolvedValue({ data: change({ status: "executed", verification: { ok: false, live: { ok: false, state: "pending" } } }) })
    api.recheckWixChange.mockResolvedValue({ data: change({ status: "verified" }) })
    await openEditor()
    expect(await screen.findByText(/still shows the old values/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Check the live page again" }))
    await waitFor(() => expect(api.recheckWixChange).toHaveBeenCalledWith(PROJECT, "chg1"))
  })

  test("a draft-only save says the live homepage is unchanged", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, lastChangeId: "chg1" } })
    agent.getChange.mockResolvedValue({ data: change({ status: "executed", error: { code: "DRAFT_SAVED_NOT_PUBLISHED", message: "draft" }, verification: { ok: false, live: { ok: false, state: "draft_only" } } }) })
    await openEditor()
    expect(await screen.findByText(/Saved as a Wix draft only, not published/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "I published it in Wix: check again" })).toBeInTheDocument()
  })

  test("a permission failure shows the Wix explanation and that nothing was changed", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, lastChangeId: "chg1" } })
    agent.getChange.mockResolvedValue({ data: change({ status: "failed", error: { code: "WIX_PERMISSION_DENIED", message: 'The Wix API key is valid but does not have permission for this. Give it "Manage SEO Settings".' } }) })
    await openEditor()
    expect(await screen.findByText(/does not have permission for this.*Nothing was changed\./)).toBeInTheDocument()
  })

  test("draft and live that cannot be reconciled: the reason is shown and Review change stays off", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, reconcile: { safe: false, conflicts: [{ key: "meta:name:twitter:card", reason: "live_only" }], explanation: 'Odito stopped before changing anything: the live page has a "twitter:card" meta tag ("summary") that the Wix draft does not have.' } } })
    await openEditor()
    expect(screen.getByTestId("wix-reconcile-conflict")).toHaveTextContent("twitter:card")
    fireEvent.change(screen.getByLabelText("New SEO title"), { target: { value: NEW.title } })
    expect(screen.getByRole("button", { name: "Review change" })).toBeDisabled()
  })

  // ── canonical / noindex / nofollow ─────────────────────────────────────────────────────────────────────────────
  const idxChange = (over = {}) => change({
    before: { ...SEO.live, canonical: HOME, canonicalSource: "inherited", robots: "index, follow", noindex: false, nofollow: false, hasOverride: true, tags: [] },
    after: { ...SEO.live, canonical: HOME, canonicalSource: "inherited", robots: "noindex, follow", robotsSource: "page", noindex: true, nofollow: false, hasOverride: true, tags: [], changed: ["noindex"] },
    ...over,
  })

  test("shows the live canonical, the robots state with its source and the notes; untouched controls send nothing", async () => {
    await openEditor()
    expect(screen.getByTestId("wix-live-canonical")).toHaveTextContent(`${HOME} · Wix default`)
    expect(screen.getByTestId("wix-live-robots")).toHaveTextContent("Indexable · Links followed")
    expect(screen.getByTestId("wix-live-robots")).toHaveTextContent("index, follow, max-image-preview:large · from the site's defaults")
    expect(screen.getByTestId("wix-indexing-notes")).toHaveTextContent("comes from the site's defaults")
    expect(screen.getByLabelText("Noindex")).not.toBeChecked()
    expect(screen.queryByRole("radio", { name: /Restore the Wix default/ })).toBeNull() // no own canonical to remove
    expect(screen.getByRole("button", { name: "Review change" })).toBeDisabled()
  })

  test("noindex only: the warning is shown and only { noindex: true } is proposed", async () => {
    api.proposeWixHomepageSeo.mockResolvedValue({ data: idxChange(), created: true })
    agent.getChange.mockResolvedValue({ data: idxChange() })
    await openEditor()
    expect(screen.queryByTestId("wix-noindex-warning")).toBeNull()
    fireEvent.click(screen.getByLabelText("Noindex"))
    expect(screen.getByTestId("wix-noindex-warning")).toHaveTextContent("This asks search engines to remove your homepage from search results.")
    fireEvent.click(screen.getByRole("button", { name: "Review change" }))
    await waitFor(() => expect(api.proposeWixHomepageSeo).toHaveBeenCalledWith(PROJECT, { noindex: true }))
    const card = await screen.findByTestId("wix-approval-noindex")
    expect(card).toHaveTextContent("Off: the page can appear in search results")
    expect(card).toHaveTextContent("On: asks search engines not to show the page")
    expect(screen.getAllByText("This asks search engines to remove your homepage from search results.").length).toBeGreaterThan(0)
    expect(screen.getByTestId("approval-card")).toHaveTextContent(HOME)
  })

  test("nofollow only proposes { nofollow: true }; turning it back off sends nothing", async () => {
    api.proposeWixHomepageSeo.mockResolvedValue({ data: idxChange(), created: true })
    agent.getChange.mockResolvedValue({ data: idxChange() })
    await openEditor()
    fireEvent.click(screen.getByLabelText("Nofollow"))
    fireEvent.click(screen.getByLabelText("Nofollow"))
    expect(screen.getByRole("button", { name: "Review change" })).toBeDisabled()
    fireEvent.click(screen.getByLabelText("Nofollow"))
    fireEvent.click(screen.getByRole("button", { name: "Review change" }))
    await waitFor(() => expect(api.proposeWixHomepageSeo).toHaveBeenCalledWith(PROJECT, { nofollow: true }))
  })

  test("canonical: a relative address is refused in the form; a URL elsewhere is warned about and proposed alone", async () => {
    api.proposeWixHomepageSeo.mockResolvedValue({ data: idxChange(), created: true })
    agent.getChange.mockResolvedValue({ data: idxChange() })
    await openEditor()
    fireEvent.click(screen.getByRole("radio", { name: "Set a canonical URL" }))
    const input = screen.getByLabelText("Canonical URL address")
    fireEvent.change(input, { target: { value: "/shop" } })
    expect(screen.getByText(/Enter a full address/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Review change" })).toBeDisabled()
    fireEvent.change(input, { target: { value: "https://www.vibrant.example/shop" } })
    expect(screen.getByTestId("wix-canonical-warning")).toHaveTextContent("may show https://www.vibrant.example/shop instead of your homepage")
    fireEvent.click(screen.getByRole("button", { name: "Review change" }))
    await waitFor(() => expect(api.proposeWixHomepageSeo).toHaveBeenCalledWith(PROJECT, { canonical: { mode: "custom", url: "https://www.vibrant.example/shop" } }))
  })

  test("restoring the Wix default is offered only when the page has its own canonical", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, indexing: { ...SEO.indexing, saved: { ...SEO.indexing.saved, canonical: `${HOME}/old`, canonicalSource: "page" } } } })
    api.proposeWixHomepageSeo.mockResolvedValue({ data: idxChange(), created: true })
    agent.getChange.mockResolvedValue({ data: idxChange() })
    await openEditor()
    fireEvent.click(screen.getByRole("radio", { name: /Restore the Wix default/ }))
    fireEvent.click(screen.getByRole("button", { name: "Review change" }))
    await waitFor(() => expect(api.proposeWixHomepageSeo).toHaveBeenCalledWith(PROJECT, { canonical: { mode: "default" } }))
  })

  test("an X-Robots-Tag header is shown with the robots state", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, indexing: { ...SEO.indexing, live: { ...SEO.indexing.live, xRobotsTag: "noindex", noindex: true }, notes: [{ code: "ROBOTS_HEADER", text: "The server also sends an X-Robots-Tag header with noindex." }] } } })
    await openEditor()
    expect(screen.getByTestId("wix-live-robots")).toHaveTextContent("Noindex (asked not to show the homepage)")
    expect(screen.getByTestId("wix-live-robots")).toHaveTextContent("X-Robots-Tag header: noindex")
    expect(screen.getByTestId("wix-indexing-notes")).toHaveTextContent("X-Robots-Tag")
  })

  test("approving a noindex change: the confirm dialog repeats the warning", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, openChangeId: "chg1" } })
    agent.getChange.mockResolvedValue({ data: idxChange() })
    await openEditor()
    fireEvent.click(await screen.findByRole("button", { name: "Approve and apply" }))
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent("Publish this noindex setting on your Wix homepage?")
    expect(dialog).toHaveTextContent("This asks search engines to remove your homepage from search results.")
    expect(dialog).toHaveTextContent(HOME)
  })

  test("pending verification names the field still old; edited in Wix after the preview asks to review the new values", async () => {
    const pending = idxChange({
      before: { ...idxChange().before }, after: { ...idxChange().after, canonical: `${HOME}/shop`, changed: ["canonical", "noindex"] },
      status: "executed", verification: { ok: false, live: { ok: false, state: "pending", fields: [{ field: "canonical", state: "live" }, { field: "noindex", state: "pending" }] } },
    })
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, lastChangeId: "chg1" } })
    agent.getChange.mockResolvedValue({ data: pending })
    await openEditor()
    expect(await screen.findByText(/Pending verification: the public homepage shows the new canonical URL but still the old noindex setting/)).toBeInTheDocument()
  })

  test("tags changed in Wix after the preview: nothing written, and Review the updated values reloads the editor", async () => {
    api.getWixHomepageSeo.mockResolvedValue({ data: { ...SEO, lastChangeId: "chg1" } })
    agent.getChange.mockResolvedValue({ data: idxChange({ status: "failed", error: { code: "LIVE_VALUE_CHANGED", message: "x" } }) })
    await openEditor()
    expect(await screen.findByText(/changed in Wix after this preview, so nothing was written/)).toBeInTheDocument()
    const calls = api.getWixHomepageSeo.mock.calls.length
    fireEvent.click(screen.getByRole("button", { name: "Review the updated values" }))
    await waitFor(() => expect(api.getWixHomepageSeo.mock.calls.length).toBeGreaterThan(calls))
  })
})
