import { describe, test, expect, vi, beforeEach } from "vitest"
import "@testing-library/jest-dom/vitest"
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import ConnectedAccountsCard from "./ConnectedAccountsCard"
import apiService from "@/lib/apiService"

/** The WordPress section of Connected accounts with the real hooks and a real query client; only apiService is faked. */
const project = vi.hoisted(() => ({ activeProjectId: "p1" }))
vi.mock("@/components/settings/profile/WixProviderRow", () => ({ default: () => null }))
vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => project }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/app/settings/profile", useSearchParams: () => new URLSearchParams() }))
vi.mock("@/lib/apiService", () => ({
  default: Object.fromEntries(["getGoogleServiceConnections", "getWordPressStatus", "getWordPressPluginStatus", "getWordPressCapabilities", "getWordPressForms", "verifyWordPressConnection", "connectWordPress", "disconnectWordPress", "disconnectWordPressPlugin", "rotateWordPressPluginKey", "generateWordPressPairingToken", "downloadWordPressPlugin", "downloadSeoBridgePlugin"].map((k) => [k, vi.fn()])),
}))

const ok = (data) => Promise.resolve({ success: true, data })
const SAVED = { saved: true, status: "connected", siteUrl: "https://example.com" }
const PASSWORD = { connected: true, status: "connected", method: "application_password", siteName: "My Site", siteUrl: "https://example.com", applicationPassword: SAVED }
const VIA_PLUGIN = { connected: true, status: "connected", method: "plugin", siteUrl: "https://example.com", applicationPassword: { saved: false } }
const NONE = { connected: false, status: "not_connected" }
const plugin = (fixes = {}, over = {}) => ({ installed: true, connected: true, pluginVersion: "2.0.0", formsDetected: 2, siteUrl: "https://example.com", lastSeenAt: null, lastFormSyncAt: null, fixes: { available: true, allowed: true, needsUpdate: false, confirmed: true, problem: null, ...fixes }, ...over })
const CAPS = { connected: true, provider: "rank_math", providerLabel: "Rank Math", providers: ["rank_math"], ambiguous: false, bridgeInstalled: true, bridgeActive: true, bridgeVersion: "1.13.0", bridgeVersionSupported: true, bridgeUpdateAvailable: false, capabilities: { title: { write: true }, metaDescription: { write: true }, canonical: { write: false } } }
const BLOCKED = { code: "SITE_BLOCKING_ODITO", title: "Your site is blocking Odito", message: "A firewall refused the request. Nothing was changed.", steps: ["Open your firewall.", "Allow requests to https://example.com/wp-json/odito/v1/."] }

let state
beforeEach(() => {
  vi.clearAllMocks()
  project.activeProjectId = "p1"
  state = { status: NONE, plugin: { installed: false, connected: false }, caps: CAPS }
  apiService.getGoogleServiceConnections.mockImplementation(() => ok({}))
  apiService.getWordPressStatus.mockImplementation(() => ok(state.status))
  apiService.getWordPressPluginStatus.mockImplementation(() => ok(state.plugin))
  apiService.getWordPressCapabilities.mockImplementation(() => ok(state.caps))
  apiService.getWordPressForms.mockImplementation(() => ok([]))
  apiService.verifyWordPressConnection.mockImplementation(() => ok(state.status))
  apiService.disconnectWordPress.mockImplementation(() => ok(null))
  apiService.disconnectWordPressPlugin.mockImplementation(() => ok({ revoked: true }))
  apiService.rotateWordPressPluginKey.mockImplementation(() => ok({ requested: true }))
  apiService.downloadWordPressPlugin.mockResolvedValue()
  apiService.generateWordPressPairingToken.mockImplementation(() => ok({ token: "tok-123", expiresAt: null }))
})

const show = async (over = {}) => {
  Object.assign(state, over)
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ConnectedAccountsCard /></QueryClientProvider>)
  await screen.findByRole("button", { name: /Advanced \/ legacy/ })
}
const button = (name) => screen.getByRole("button", { name })
const openAdvanced = () => { fireEvent.click(button(/Advanced \/ legacy/)); return screen.getByTestId("wordpress-advanced") }
const openDetails = () => fireEvent.click(button("Show WordPress details"))

describe("connecting", () => {
  test("not connected: the plugin is the way in; the password form is only under Advanced / legacy", async () => {
    await show()
    expect(screen.queryByText(/Application Password/)).not.toBeInTheDocument()
    fireEvent.click(button("Connect WordPress"))
    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveTextContent("apply the SEO changes you approve, in WordPress or in Odito")
    expect(dialog).toHaveTextContent("No WordPress password is needed")
    fireEvent.click(within(dialog).getByRole("button", { name: "Download the Odito plugin" }))
    expect(apiService.downloadWordPressPlugin).toHaveBeenCalledTimes(1)
    expect(apiService.downloadSeoBridgePlugin).not.toHaveBeenCalled()
  })

  test("the dialog turns to connected when the site pairs, and the rest of the section follows", async () => {
    await show()
    fireEvent.click(button("Connect WordPress"))
    fireEvent.click(await screen.findByRole("button", { name: "Create pairing token" }))
    expect(await screen.findByLabelText("Pairing token")).toHaveValue("tok-123")
    expect(screen.getByText(/Waiting for your site to connect/)).toBeInTheDocument()
    Object.assign(state, { status: VIA_PLUGIN, plugin: plugin() })
    expect(await screen.findByText("Your WordPress site is connected.", {}, { timeout: 7000 })).toBeInTheDocument()
    await waitFor(() => expect(apiService.getWordPressStatus.mock.calls.length).toBeGreaterThan(1))
    fireEvent.click(button("Done"))
    expect(await screen.findByText("Connected")).toBeInTheDocument()
  }, 10000)

  test("Application Password form still works from Advanced / legacy", async () => {
    apiService.connectWordPress.mockImplementation(() => ok(PASSWORD))
    await show()
    openAdvanced()
    fireEvent.click(button("Use an Application Password"))
    const dialog = await screen.findByRole("dialog")
    for (const [label, value] of [["Website URL", "https://example.com"], ["WordPress Username", "admin"], ["Application Password", "abcd efgh"]]) fireEvent.change(within(dialog).getByLabelText(label), { target: { value } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Connect" }))
    await waitFor(() => expect(apiService.connectWordPress).toHaveBeenCalledWith("p1", { siteUrl: "https://example.com", username: "admin", applicationPassword: "abcd efgh" }))
  })

  test("no project: nothing to connect", async () => {
    project.activeProjectId = null
    render(<QueryClientProvider client={new QueryClient()}><ConnectedAccountsCard /></QueryClientProvider>)
    expect(await screen.findByRole("button", { name: "Connect WordPress" })).toBeDisabled()
  })

  test("the status cannot be loaded: says so instead of 'Not connected'", async () => {
    apiService.getWordPressPluginStatus.mockRejectedValue(new Error("down"))
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ConnectedAccountsCard /></QueryClientProvider>)
    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Connect WordPress" })).not.toBeInTheDocument()
  })
})

describe("connected through the plugin", () => {
  test("version, what can be applied, forms; no notice", async () => {
    await show({ status: VIA_PLUGIN, plugin: plugin() })
    expect(screen.getByText(/Odito plugin 2\.0\.0/)).toBeInTheDocument()
    expect(screen.queryByTestId("wordpress-notice")).not.toBeInTheDocument()
    expect(apiService.getWordPressCapabilities).not.toHaveBeenCalled()
    openDetails()
    expect(await screen.findByText("Can apply: Title, Meta description")).toBeInTheDocument()
    expect(screen.getByText("Rank Math")).toBeInTheDocument()
    expect(screen.getByText("2 forms detected")).toBeInTheDocument()
  })

  test("Check connection asks the plugin, never the password", async () => {
    await show({ status: { ...VIA_PLUGIN, applicationPassword: SAVED }, plugin: plugin() })
    fireEvent.click(button("Check connection"))
    expect(await screen.findByText("The connection works.")).toBeInTheDocument()
    expect(apiService.verifyWordPressConnection).toHaveBeenCalledWith("p1", "plugin")
  })

  test("a check the site refuses shows the reason and the steps right away", async () => {
    await show({ status: VIA_PLUGIN, plugin: plugin() })
    apiService.verifyWordPressConnection.mockImplementation(() => { state.plugin = plugin({ problem: BLOCKED }); return Promise.reject(new Error("blocked")) })
    fireEvent.click(button("Check connection"))
    const notice = await screen.findByTestId("wordpress-notice")
    expect(notice).toHaveTextContent("Your site is blocking Odito")
    expect(within(notice).getAllByRole("listitem").map((l) => l.textContent)).toEqual(BLOCKED.steps)
    expect(within(notice).getByRole("button", { name: "Check again" })).toBeInTheDocument()
    expect(screen.getByText("Blocked by your site")).toBeInTheDocument()
    openDetails()
    expect(screen.getByText("Available once Odito can reach your site.")).toBeInTheDocument()
    expect(apiService.getWordPressCapabilities).not.toHaveBeenCalled()
  })

  test("wrong clock, missing permission and an old plugin each say what to do", async () => {
    await show({ status: VIA_PLUGIN, plugin: plugin({ problem: { code: "SITE_CLOCK_WRONG", title: "Your site's clock is wrong", message: "It is 10 minutes behind.", steps: ["Ask your hosting provider."] } }) })
    expect(screen.getByTestId("wordpress-notice")).toHaveTextContent(/clock is wrong.*10 minutes behind.*hosting provider/)
  })
  test("not allowed yet: steps in WordPress, no pointless check button", async () => {
    await show({ plugin: plugin({ allowed: false }) })
    const notice = screen.getByTestId("wordpress-notice")
    expect(notice).toHaveTextContent("Allow Odito to apply fixes")
    expect(within(notice).queryByRole("button")).not.toBeInTheDocument()
  })
  test("old plugin: download", async () => {
    await show({ plugin: plugin({ allowed: false, needsUpdate: true }, { pluginVersion: "1.4.0" }) })
    fireEvent.click(within(screen.getByTestId("wordpress-notice")).getByRole("button", { name: "Download the Odito plugin" }))
    await waitFor(() => expect(apiService.downloadWordPressPlugin).toHaveBeenCalledTimes(1))
  })

  test("Disconnect says what stops, and ends the plugin connection only", async () => {
    await show({ status: { ...VIA_PLUGIN, applicationPassword: SAVED }, plugin: plugin() })
    fireEvent.click(button("Disconnect"))
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent("leads are no longer collected")
    expect(apiService.disconnectWordPressPlugin).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole("button", { name: "Disconnect" }))
    await waitFor(() => expect(apiService.disconnectWordPressPlugin).toHaveBeenCalledWith("p1"))
    expect(apiService.disconnectWordPress).not.toHaveBeenCalled()
  })

  test("Advanced: replace the key, and remove a saved password without touching the plugin", async () => {
    await show({ status: { ...VIA_PLUGIN, applicationPassword: SAVED }, plugin: plugin() })
    const advanced = openAdvanced()
    fireEvent.click(within(advanced).getByRole("button", { name: "Replace the key" }))
    expect(await within(advanced).findByText(/next time the plugin checks in/)).toBeInTheDocument()
    fireEvent.click(within(advanced).getByRole("button", { name: "Remove password" }))
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog).toHaveTextContent("The Odito plugin stays connected.")
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove password" }))
    await waitFor(() => expect(apiService.disconnectWordPress).toHaveBeenCalledWith("p1"))
    expect(apiService.disconnectWordPressPlugin).not.toHaveBeenCalled()
  })
})

describe("connected with an Application Password", () => {
  test("still works, and offers the plugin", async () => {
    await show({ status: PASSWORD })
    expect(screen.getByText("My Site")).toBeInTheDocument()
    expect(screen.getByText("Connected")).toBeInTheDocument()
    fireEvent.click(within(screen.getByTestId("wordpress-notice")).getByRole("button", { name: "Connect the plugin" }))
    expect(await screen.findByRole("dialog")).toHaveTextContent("Create a pairing token")
  })
  test("checking the password does not name the plugin", async () => {
    await show({ status: PASSWORD })
    fireEvent.click(within(openAdvanced()).getByRole("button", { name: "Check password" }))
    await waitFor(() => expect(apiService.verifyWordPressConnection).toHaveBeenCalledWith("p1", undefined))
  })
  test("a refused password is explained", async () => {
    await show({ status: { ...PASSWORD, connected: false, status: "verification_failed", lastError: "Wrong password.", applicationPassword: { ...SAVED, status: "verification_failed" } } })
    expect(screen.getByTestId("wordpress-notice")).toHaveTextContent("Wrong password.")
    expect(within(openAdvanced()).getByText("Not working")).toBeInTheDocument()
  })
  test.each([
    ["several SEO plugins", { ...CAPS, ambiguous: true, providers: ["rank_math", "yoast"] }, /more than one SEO plugin: Rank Math, Yoast SEO/],
    ["no plugin on the site", { ...CAPS, bridgeInstalled: false, bridgeActive: false }, /Install and activate the Odito plugin/],
    ["an older one", { ...CAPS, bridgeUpdateAvailable: true }, /deactivate it afterwards/],
  ])("SEO fixes: %s", async (_name, caps, text) => {
    await show({ status: PASSWORD, caps })
    openDetails()
    expect(await screen.findByText(text)).toBeInTheDocument()
  })
})
