import { describe, test, expect, vi, beforeAll, beforeEach } from "vitest"
import { render, screen, fireEvent, waitFor, within, act, configure } from "@testing-library/react"
import { createElement } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

// Only the HTTP layer is mocked: the real hook (window rules), query keys, mapping and components run.
const svc = vi.hoisted(() => ({ getSection: vi.fn() }))
const project = vi.hoisted(() => ({ current: { _id: "p1", main_url: "https://www.asgeyehospital.com" } }))
const scanSvc = vi.hoisted(() => ({ saved: {}, compare: null }))
vi.mock("@/services/seoScanService", async () => {
  const { comparisonAnswer } = await import("@/test-utils/reportComparison")
  scanSvc.compare = vi.fn(async (_pid, q) => comparisonAnswer(q, scanSvc.saved))
  return { default: scanSvc, seoScanService: scanSvc }
})
vi.mock("@/services/domainOverviewService", () => ({
  default: svc,
  domainOverviewService: svc,
  DEFAULT_HISTORY_MONTHS: 12,
  DOMAIN_OVERVIEW_SECTIONS: ["rank-overview", "history", "ranked-keywords", "competitors", "backlinks"],
}))
vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProject: project.current }) }))

import TrafficHistoryDashboard from "./TrafficHistoryDashboard"
import { __resetReportRangeForTests, setReportRange } from "@/hooks/useReportRange"
import { withPageHeader } from "@/test-utils/pageHeader"
import { REAL_ITEMS, OLDER_ITEMS, envelope } from "./testFixtures"

const ok = (data) => ({ success: true, data })
const win12 = () => ok(envelope(REAL_ITEMS, 12))
const win24 = () => ok(envelope([...REAL_ITEMS, ...OLDER_ITEMS], 24))
const apiError = (message, { status = 502, code = "PROVIDER_UNAVAILABLE" } = {}) => Object.assign(new Error(message), { status, code })

// The saved current figures (rank-overview) are the newest month's, saved on Oct 27, 2026.
const rank = () => ok({ section: "rank-overview", target: "asgeyehospital.com", market: { location: "India", language: "English" }, fetchedAt: "2026-10-27T05:42:19.355Z", result: { organic: REAL_ITEMS[0] } })

/** Default server: the 12-month history and the current figures. `impl` answers the history; override per test. */
function serve(impl, rankImpl = rank) {
  svc.getSection.mockImplementation(async (pid, section, opts) => (section === "rank-overview" ? rankImpl() : (impl ?? win12)(pid, section, opts)))
}
const calls = () => svc.getSection.mock.calls.map(([pid, section, opts]) => ({ pid, section, refresh: Boolean(opts?.refresh), months: opts?.months }))

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(createElement(QueryClientProvider, { client }, withPageHeader(createElement(TrafficHistoryDashboard))))
}

const rows = () => within(screen.getByTestId("th-table")).getAllByTestId("th-row")
const deferred = () => { let resolve; let reject; const promise = new Promise((res, rej) => { resolve = res; reject = rej }); return { promise, resolve, reject } }

beforeAll(() => {
  configure({ asyncUtilTimeout: 5000 }) // headroom for a loaded full-suite run
  vi.setConfig({ testTimeout: 30000 })
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
})
beforeEach(() => {
  vi.clearAllMocks()
  project.current = { _id: "p1", main_url: "https://www.asgeyehospital.com" }
  scanSvc.saved = {}
  __resetReportRangeForTests()
  // Twelve months: compared with the monthly history (no snapshot that old is saved), as the page did before the shared range existed.
  setReportRange("12m")
  serve()
})

describe("Traffic History: loading and the header", () => {
  test("reads the shared 12-month history and the saved current figures, without skipping the cache, and the saved comparison once", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    expect(calls()).toEqual([{ pid: "p1", section: "history", refresh: false, months: 12 }, { pid: "p1", section: "rank-overview", refresh: false, months: undefined }])
    expect(scanSvc.compare).toHaveBeenCalledTimes(1)
    expect(scanSvc.compare).toHaveBeenCalledWith("p1", { parts: ["rank-overview"], range: "12m" }, expect.anything())
  })

  test("the page frame is there at once and every section has its own skeleton", async () => {
    svc.getSection.mockImplementation(() => new Promise(() => {}))
    renderPage()
    expect(screen.getByRole("heading", { name: "Traffic" })).toBeTruthy()
    expect(screen.getByTestId("th-domain").textContent).toBe("asgeyehospital.com") // from the project, before any answer
    expect(document.querySelectorAll(".skeleton-shimmer").length).toBeGreaterThanOrEqual(8)
    expect(screen.queryByRole("alert")).toBeNull()
    expect(screen.queryByRole("progressbar")).toBeNull()
  })

  test("shows the domain, the market and the dates shown (the range control and 'last updated' are in the report bar)", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    expect(screen.getByTestId("th-domain").textContent).toBe("asgeyehospital.com")
    expect(screen.getByTestId("th-market").textContent).toBe("Google India, English")
    expect(screen.getByTestId("th-shown").textContent).toBe("Showing October 2025 – Oct 27, 2026")
    expect(screen.queryByRole("group", { name: "Date range" })).toBeNull()
  })

  test("asks for a project when none is selected", () => {
    project.current = null
    renderPage()
    expect(screen.getByText("Select a project to see its traffic history.")).toBeTruthy()
    expect(svc.getSection).not.toHaveBeenCalled()
  })
})

describe("Traffic History: summary cards", () => {
  test("latest month vs the first month of the range, with the peak underneath (real asgeyehospital.com figures)", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    const card = (k) => screen.getByTestId(`th-card-${k}`)

    expect(card("traffic").textContent).toMatch(/Organic traffic.*100\.9K/)
    expect(screen.getByTestId("th-change-traffic").getAttribute("data-state")).toBe("down")
    expect(screen.getByTestId("th-change-traffic").textContent).toMatch(/48%/)
    expect(screen.getByTestId("th-change-traffic").className).toMatch(/text-poor-ink/)
    expect(card("traffic").textContent).toMatch(/vs\. Oct 2025/)
    expect(screen.getByTestId("th-peak-traffic").textContent).toBe("Peak 195.8K (Oct 25)")

    expect(card("keywords").textContent).toMatch(/4\.2K/)
    expect(screen.getByTestId("th-change-keywords").textContent).toMatch(/71%/)
    expect(screen.getByTestId("th-peak-keywords").textContent).toBe("Peak 16.6K (Feb 26)")

    expect(card("value").textContent).toMatch(/\$25\.1K/)
    expect(screen.getByTestId("th-change-value").textContent).toMatch(/60%/)
    expect(screen.getByTestId("th-peak-value").textContent).toBe("Peak $63.2K (Oct 25)")

    expect(card("top10").textContent).toMatch(/1\.5K/)
    expect(screen.getByTestId("th-change-top10").getAttribute("data-state")).toBe("up")
    expect(screen.getByTestId("th-change-top10").className).toMatch(/text-good-ink/)
    expect(screen.getByTestId("th-change-top10").textContent).toMatch(/21%/)
    expect(screen.getByTestId("th-peak-top10").textContent).toBe("Peak 1.5K (Jan 26)")
  })

  test("the exact figure is on hover, and traffic is labelled as an estimate with the CTR hint", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    expect(within(screen.getByTestId("th-card-traffic")).getByText("100.9K").getAttribute("title")).toBe("100,942")
    expect(screen.getByTestId("th-label-traffic").getAttribute("title")).toBe("Estimated from rankings × CTR")
    expect(screen.getByTestId("th-label-traffic").textContent).toMatch(/Estimated from rankings × CTR/) // read out, not only on hover
  })

  test("the comparison follows the selected range: a saved snapshot at or before the comparison day is the baseline", async () => {
    scanSvc.saved = { "rank-overview": { latest: { capturedAt: "2026-10-27T05:42:19Z", values: REAL_ITEMS[0] }, comparisonDate: "2026-10-20T05:42:19Z", baseline: { capturedAt: "2026-10-20T04:00:00Z", values: { ...REAL_ITEMS[0], etv: 90000 } }, series: [{ capturedAt: "2026-10-20T04:00:00Z", values: { ...REAL_ITEMS[0], etv: 90000 } }], history: 2 } }
    setReportRange("7d")
    renderPage()
    await screen.findByTestId("th-summary")
    await waitFor(() => expect(screen.getByTestId("th-change-traffic").textContent).toMatch(/\+10\.9K \(\+12%\) vs\. Oct 20, 2026/)) // the fixture is not from this week: the real date is named
    expect(screen.getByTestId("th-change-traffic").className).toMatch(/text-good-ink/)
    expect(screen.getByTestId("th-change-keywords").textContent).toMatch(/No change/)
    expect(screen.getByTestId("th-main-chart").getAttribute("data-metric")).toBe("traffic")
  })

  test("no saved baseline for a short range: 'No comparison data', never a zero", async () => {
    setReportRange("30d")
    renderPage()
    await screen.findByTestId("th-summary")
    await waitFor(() => expect(screen.getByTestId("th-change-traffic").textContent).toBe("No comparison data"))
  })

  test("the four cards fill the row at 200px or more each (four wide, then fewer as space runs out)", async () => {
    renderPage()
    const summary = await screen.findByTestId("th-summary")
    expect(summary.style.gridTemplateColumns).toBe("repeat(auto-fit, minmax(min(200px, 100%), 1fr))")
    expect(screen.getByTestId("th-summary").children).toHaveLength(4)
  })
})

describe("Traffic History: changing the range only reads saved data", () => {
  test("each range is one saved-comparison read; the history and the current figures are not asked again, and nothing is collected", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    for (const r of ["7d", "30d", "90d", "12m", "7d"]) await act(async () => { setReportRange(r) })
    await waitFor(() => expect(scanSvc.compare).toHaveBeenCalledTimes(4)) // 12m was already read; 7d again is cached
    expect(calls()).toHaveLength(2)
    expect(calls().every((c) => c.refresh === false)).toBe(true)
  })
})

describe("Traffic History: automatic data (no manual refresh)", () => {
  test("no Refresh button, and the page never asks the server to skip its cache", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    expect(screen.queryByRole("button", { name: /^refresh/i })).toBeNull()
    expect(calls().every((c) => c.refresh === false)).toBe(true)
  })
})

describe("Traffic History: charts", () => {
  test("every section has a titled card", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    for (const name of ["Traffic: last 12 months", "Where keywords ranked each month", "Keyword movement each month", "Month by month"]) {
      expect(screen.getByRole("heading", { name })).toBeTruthy()
    }
    for (const id of ["th-main-chart", "th-distribution-chart", "th-movement-chart"]) expect(screen.getByTestId(id)).toBeTruthy()
  })

  test("the cards switch the main chart: the chosen card is pressed and badged 'On chart', and the title follows", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    const card = (k) => screen.getByTestId(`th-card-${k}`)
    expect(card("traffic").getAttribute("aria-pressed")).toBe("true")
    expect(card("traffic").textContent).toMatch(/On chart/)
    fireEvent.click(card("keywords"))
    expect(card("keywords").getAttribute("aria-pressed")).toBe("true")
    expect(card("traffic").getAttribute("aria-pressed")).toBe("false")
    expect(card("traffic").textContent).not.toMatch(/On chart/)
    expect(screen.getByTestId("th-main-chart").getAttribute("data-metric")).toBe("keywords")
    expect(screen.getByRole("heading", { name: "Keywords: last 12 months" })).toBeTruthy()
    fireEvent.click(card("top10"))
    expect(screen.getByRole("heading", { name: "Top 10 keywords: last 12 months" })).toBeTruthy()
  })

  test("the strip starts on the current figures and the arrows step through the points", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    expect(screen.getByTestId("th-month-label").textContent).toBe("Oct 27")
    expect(screen.getByTestId("th-month-traffic").textContent).toMatch(/^100\.9K.*62\.3%/)
    expect(screen.getByRole("button", { name: "Next point" }).disabled).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "Previous point" }))
    fireEvent.click(screen.getByRole("button", { name: "Previous point" }))
    expect(screen.getByTestId("th-month-label").textContent).toBe("Aug 26")
    expect(screen.getByTestId("th-month-traffic").textContent).toMatch(/31\.1%/)
  })

  test("the story box names the peak, the drop since, and the biggest fall", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    const story = screen.getByTestId("th-story").textContent
    expect(story).toMatch(/^Traffic peaked at 195\.8K a month in Oct 2025 and has dropped 48% since\./)
    expect(story).toMatch(/August \(−31%\)/)
    expect(within(screen.getByTestId("th-story")).getAllByText(/195\.8K a month/)[0].tagName).toBe("STRONG")
  })

  test("the ranking and movement cards have a colour key and a one-line note", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    expect(within(screen.getByRole("list", { name: "Position groups" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Top 3", "4–10", "11–20", "21–100"])
    expect(within(screen.getByRole("list", { name: "Movement types" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["New", "Improved", "Declined", "Lost"])
    expect(screen.getByTestId("th-distribution-note").textContent).toMatch(/^Keywords in .* most in number/)
    expect(screen.getByTestId("th-movement-note").textContent).toMatch(/^In \d+ of 13 months, more keywords/)
  })
})

describe("Traffic History: monthly table", () => {
  test("newest month first; Δ columns are coloured with arrows; the oldest month shows —", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    const r = rows()
    const cells = (row) => within(row).getAllByRole("cell")

    expect(cells(r[0])[0].textContent).toBe("Oct 26")
    expect(cells(r[0])[1].textContent).toBe("100.9K")
    expect(cells(r[0])[1].querySelector("span").getAttribute("title")).toBe("100,942")
    const up = cells(r[0])[2].querySelector("[data-direction]")
    expect(up.getAttribute("data-direction")).toBe("up")
    expect(up.textContent).toMatch(/▲.*62\.3%/)
    expect(up.className).toMatch(/text-good-ink/)
    expect(cells(r[0])[5].textContent).toBe("$25.1K")

    const aug = r.find((row) => cells(row)[0].textContent === "Aug 26")
    const down = cells(aug)[2].querySelector("[data-direction]")
    expect(down.getAttribute("data-direction")).toBe("down")
    expect(down.textContent).toMatch(/▼.*31\.1%/)
    expect(down.className).toMatch(/text-poor-ink/)

    const oldest = r.at(-1)
    expect(cells(oldest)[0].textContent).toBe("Oct 25")
    expect(cells(oldest)[2].textContent).toBe("—")
    expect(cells(oldest)[4].textContent).toBe("—")
  })

  test("has every column the spec asks for, in order", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    const heads = within(screen.getByTestId("th-table")).getAllByRole("columnheader").map((h) => h.querySelector("button").textContent)
    expect(heads).toEqual(["Month", "Traffic", "Change", "Keywords", "Change", "Value", "Top 3", "4–10", "11–20", "New", "Improved", "Declined", "Lost"])
  })

  test("every column sorts: first click descending, second ascending, with aria-sort", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    const table = screen.getByTestId("th-table")
    const first = () => within(rows()[0]).getAllByRole("cell")[0].textContent
    const header = (label) => within(table).getByRole("button", { name: label }).closest("th")

    expect(header("Month").getAttribute("aria-sort")).toBe("descending")
    fireEvent.click(within(table).getByRole("button", { name: "Traffic" }))
    expect(first()).toBe("Oct 25") // 195.8K is the highest
    expect(header("Traffic").getAttribute("aria-sort")).toBe("descending")
    expect(header("Month").getAttribute("aria-sort")).toBe("none")
    fireEvent.click(within(table).getByRole("button", { name: "Traffic" }))
    expect(first()).toBe("Sep 26") // 62.2K is the lowest
    expect(header("Traffic").getAttribute("aria-sort")).toBe("ascending")

    fireEvent.click(within(table).getByRole("button", { name: "Sort by Traffic change" }))
    expect(first()).toBe("Oct 26") // +62.3%
    fireEvent.click(within(table).getByRole("button", { name: "Sort by Traffic change" }))
    expect(first()).toBe("Aug 26") // −31.1%; the oldest month (no change) is last either way
    expect(within(rows().at(-1)).getAllByRole("cell")[0].textContent).toBe("Oct 25")

    for (const label of ["Keywords", "Sort by Keywords change", "Value", "Top 3", "4–10", "11–20", "New", "Improved", "Declined", "Lost"]) {
      fireEvent.click(within(table).getByRole("button", { name: label }))
      expect(header(label).getAttribute("aria-sort")).toBe("descending")
      expect(rows()).toHaveLength(13)
    }
  })

  test("a month without data shows — and sorts last", async () => {
    const gap = REAL_ITEMS.map((i) => (i.year === 2026 && i.month === 3 ? { ...i, etv: null, count: null, estimated_paid_traffic_cost: null } : i))
    serve(async () => ok(envelope(gap, 12)))
    renderPage()
    await screen.findByTestId("th-summary")
    const mar = rows().find((row) => within(row).getAllByRole("cell")[0].textContent === "Mar 26")
    expect(within(mar).getAllByRole("cell")[1].textContent).toBe("—")
    expect(within(mar).getAllByRole("cell")[5].textContent).toBe("—")
    expect(mar.textContent).not.toMatch(/NaN|undefined/)
    fireEvent.click(within(screen.getByTestId("th-table")).getByRole("button", { name: "Traffic" }))
    expect(within(rows().at(-1)).getAllByRole("cell")[0].textContent).toBe("Mar 26")
  })

  test("the table scrolls sideways on a narrow screen instead of squashing", async () => {
    renderPage()
    const table = await screen.findByTestId("th-table")
    expect(table.className).toMatch(/min-w-\[820px\]/)
    expect(table.parentElement.className).toMatch(/overflow-x-auto/)
  })
})

describe("Traffic History: CSV export", () => {
  async function exportedText() {
    const blobs = []
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
    globalThis.URL.createObjectURL = vi.fn((b) => { blobs.push(b); return "blob:test" })
    globalThis.URL.revokeObjectURL = vi.fn()
    fireEvent.click(screen.getByRole("button", { name: /Export CSV/ }))
    await waitFor(() => expect(blobs).toHaveLength(1))
    const text = await new Promise((resolve) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.readAsText(blobs[0]) })
    const download = clicks.mock.contexts[0]?.download
    clicks.mockRestore()
    delete globalThis.URL.createObjectURL
    delete globalThis.URL.revokeObjectURL
    return { lines: text.replace(/^﻿/, "").split("\r\n"), download }
  }

  test("exports the monthly table, in the order shown, with the file named after the domain", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    const { lines, download } = await exportedText()
    expect(lines[0]).toBe("Month,Est. traffic,Traffic change %,Keywords,Keywords change %,Traffic value (USD),#1,#2–3,#4–10,#11–20,New,Up,Down,Lost")
    expect(lines).toHaveLength(14) // header + 13 months
    expect(lines[1]).toMatch(/^2026-10,100942,62\.3,4166,/)
    expect(download).toBe("traffic-history_asgeyehospital.com_12-months.csv")
    expect(await screen.findByText("Exported 13 months.")).toBeTruthy()
  })

  test("follows the current sort", async () => {
    renderPage()
    await screen.findByTestId("th-summary")
    fireEvent.click(within(screen.getByTestId("th-table")).getByRole("button", { name: "Traffic" }))
    const { lines } = await exportedText()
    expect(lines[1]).toMatch(/^2025-10,195799,/) // highest traffic first
    expect(lines).toHaveLength(14)
  })
})

describe("Traffic History: every section fails and recovers on its own", () => {
  test("an error shows inline in each section, with Retry, and Retry asks again", async () => {
    let healthy = false
    const fail = () => { if (!healthy) throw apiError("The data service is temporarily unavailable. Please try again later.") }
    serve(async () => { fail(); return win12() }, async () => { fail(); return rank() })
    renderPage()
    const alerts = await screen.findAllByRole("alert")
    expect(alerts).toHaveLength(5) // summary, 3 charts, table
    for (const a of alerts) {
      expect(a.textContent).toMatch(/temporarily unavailable/)
      expect(within(a).getByRole("button", { name: "Retry" })).toBeTruthy()
    }
    expect(screen.getByRole("heading", { name: "Month by month" })).toBeTruthy() // the sections' frames stay
    healthy = true
    for (const a of screen.getAllByRole("alert")) fireEvent.click(within(a).getByRole("button", { name: "Retry" }))
    await screen.findByTestId("th-summary")
    await waitFor(() => expect(screen.queryAllByRole("alert")).toHaveLength(0))
    expect(rows()).toHaveLength(13)
  })

  test("an offline request gets a plain connectivity message", async () => {
    serve(async () => { throw new Error("Failed to fetch") }, async () => { throw new Error("Failed to fetch") })
    renderPage()
    expect((await screen.findAllByRole("alert"))[0].textContent).toMatch(/Couldn't reach Odito/)
  })

  test("a project without a public domain gets one message, not six errors", async () => {
    const invalid = async () => { throw apiError("The project's website does not have a public domain name", { status: 422, code: "INVALID_TARGET" }) }
    serve(invalid, invalid)
    renderPage()
    expect(await screen.findByText(/does not have a public domain name, so its traffic history cannot be loaded/)).toBeTruthy()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull()
    expect(screen.queryByTestId("th-summary")).toBeNull()
  })
})

describe("Traffic History: no saved data", () => {
  test("nothing saved at all: one message pointing at Refresh, no charts, nothing collected", async () => {
    const missing = async () => { throw Object.assign(new Error("No saved results for this view yet."), { status: 404, code: "NOT_SCANNED" }) }
    serve(missing, missing)
    renderPage()
    expect(await screen.findByText(/No saved traffic data yet for this domain/)).toBeTruthy()
    for (const id of ["th-summary", "th-main-chart", "th-table"]) expect(screen.queryByTestId(id)).toBeNull()
  })

  test("only the current figures saved: the cards show them, the monthly charts say there is no history", async () => {
    serve(async () => ok(envelope([], 12)))
    renderPage()
    await screen.findByTestId("th-summary")
    expect(screen.getByTestId("th-card-traffic").textContent).toMatch(/100\.9K/)
    expect(screen.getByTestId("th-change-traffic").textContent).toBe("No comparison data")
  })
})
