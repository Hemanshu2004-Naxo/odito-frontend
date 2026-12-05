import { describe, test, expect, vi, beforeAll, beforeEach } from "vitest"
import { render, screen, fireEvent, waitFor, within, act, configure } from "@testing-library/react"
import { createElement } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

// Only the HTTP layer is mocked: the real hook, query keys, mapping and components run.
const svc = vi.hoisted(() => ({ getSection: vi.fn() }))
const settingsSvc = vi.hoisted(() => ({ get: vi.fn() }))
const mineSvc = vi.hoisted(() => ({ list: vi.fn(async () => ({ success: true, data: { competitors: [], limit: 100 } })), get: vi.fn(), refresh: vi.fn() }))
const scanSvc = vi.hoisted(() => ({ saved: {}, compare: null }))
vi.mock("@/services/seoScanService", async () => {
  const { comparisonAnswer } = await import("@/test-utils/reportComparison")
  scanSvc.compare = vi.fn(async (_pid, q) => comparisonAnswer(q, scanSvc.saved))
  return { default: scanSvc, seoScanService: scanSvc }
})
vi.mock("@/services/myCompetitorsService", () => ({ default: mineSvc, myCompetitorsService: mineSvc }))
const anchorSvc = vi.hoisted(() => ({ get: vi.fn(), data: { saved: false, brand_terms: [], target_keywords: [] } }))
const project = vi.hoisted(() => ({ current: { _id: "p1", main_url: "https://www.asgeyehospital.com" } }))
vi.mock("@/services/domainOverviewService", () => ({
  default: svc,
  domainOverviewService: svc,
  DOMAIN_OVERVIEW_SECTIONS: ["rank-overview", "history", "ranked-keywords", "competitors", "backlinks"],
  DEFAULT_HISTORY_MONTHS: 12,
}))
vi.mock("@/services/anchorSettingsService", () => ({ default: anchorSvc, anchorSettingsService: anchorSvc }))
vi.mock("@/services/competitorSettingsService", () => ({ default: settingsSvc, competitorSettingsService: settingsSvc }))
vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProject: project.current }) }))
vi.mock("next/link", () => ({ default: ({ href, children, ...p }) => <a href={href} {...p}>{children}</a> }))
const router = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import DomainOverviewDashboard from "./DomainOverviewDashboard"
import { __resetReportRangeForTests, setReportRange } from "@/hooks/useReportRange"
import { withPageHeader } from "@/test-utils/pageHeader"
import ComingSoon from "./ComingSoon"
import {
  rankOverview, history, rankedKeywords, competitors, backlinks, organic, envelope,
} from "./testFixtures"

const SECTIONS = ["rank-overview", "history", "ranked-keywords", "competitors", "backlinks"]
// The hub's extra sources, quiet by default (no error pages, a cold anchor cache); the hub's own tests make them loud.
const fixtures = () => ({
  "rank-overview": rankOverview(),
  "history": history(),
  "ranked-keywords": rankedKeywords(),
  "competitors": competitors(),
  "backlinks": backlinks(),
  "tp-counts": envelope("tp-counts", { pages: 0, errors: 0, redirects: 0 }),
  "rd-toxic-count": envelope("rd-toxic-count", { count: 0, spamAbove: 30 }),
  "rd-last-30": envelope("rd-last-30", { since: "2026-09-28", days: 30, new: 41, lost: 12 }),
  "domain-pages": envelope("domain-pages", { totalCount: 0, items: [] }),
  "anchor-profile": envelope("anchor-profile", null, { peek: true, cached: false, fetchedAt: null }),
})

/** Answer every section from `overrides` or the fixtures; an Error value rejects like apiService does. */
function answer(overrides = {}) {
  svc.getSection.mockImplementation(async (_pid, section) => {
    const r = section in overrides ? overrides[section] : fixtures()[section]
    if (r instanceof Error) throw r
    if (typeof r === "function") return r()
    return { success: true, data: r }
  })
}
const apiError = (message, { status = 502, code = "PROVIDER_UNAVAILABLE" } = {}) => Object.assign(new Error(message), { status, code })

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const ui = () => createElement(QueryClientProvider, { client }, withPageHeader(createElement(DomainOverviewDashboard)))
  const utils = render(ui())
  return { ...utils, client, rerender: () => utils.rerender(ui()) }
}
const calls = () => svc.getSection.mock.calls.map(([pid, section, opts]) => ({ pid, section, refresh: Boolean(opts?.refresh) }))
const FIVE_SECTIONS = ["rank-overview", "history", "ranked-keywords", "competitors", "backlinks"]
const fiveCalls = () => calls().filter((c) => FIVE_SECTIONS.includes(c.section))
const kpi = (name) => screen.getByTestId(`do-kpi-${name}`)

beforeAll(() => {
  configure({ asyncUtilTimeout: 5000 }) // headroom for a loaded full-suite run
  vi.setConfig({ testTimeout: 30000 })
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
})
beforeEach(() => {
  vi.clearAllMocks()
  project.current = { _id: "p1", main_url: "https://www.asgeyehospital.com" }
  settingsSvc.get.mockResolvedValue({ success: true, data: { tracked: [], excluded: [], limits: { tracked: 10, excluded: 1000 } } })
  anchorSvc.data = { saved: false, brand_terms: [], target_keywords: [] }
  anchorSvc.get.mockImplementation(async () => ({ success: true, data: anchorSvc.data }))
  scanSvc.saved = {}
  __resetReportRangeForTests()
  setReportRange("12m") // the monthly history draws the chart (no snapshot a year old is saved)
  answer()
})

const SNAP = (capturedAt, organic, backlinks) => ({
  "rank-overview": { latest: null, comparisonDate: null, baseline: { capturedAt, values: organic }, series: [{ capturedAt, values: organic }], history: 2 },
  ...(backlinks ? { backlinks: { latest: null, comparisonDate: null, baseline: { capturedAt, values: backlinks }, series: [], history: 2 } } : {}),
})

describe("Domain Overview: loading", () => {
  test("all five sections are requested at once, for the project, without skipping the cache", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(fiveCalls().map((c) => c.section).sort()).toEqual([...SECTIONS].sort())
    expect(calls().every((c) => c.pid === "p1" && c.refresh === false)).toBe(true)
  })

  test("sections show their own skeletons while loading — no page-wide spinner — and the page frame is already there", async () => {
    svc.getSection.mockImplementation(() => new Promise(() => {}))
    renderPage()
    expect(screen.getByRole("heading", { name: "Domain overview" })).toBeTruthy()
    expect(screen.getByTestId("do-domain").textContent).toBe("asgeyehospital.com") // from the project, before any answer
    expect(screen.getByTestId("do-kpis").querySelectorAll(".skeleton-shimmer").length).toBeGreaterThanOrEqual(6)
    expect(screen.queryByRole("progressbar")).toBeNull()
    expect(screen.queryByRole("alert")).toBeNull()
  })

  test("the page asks for a project when none is selected", () => {
    project.current = null
    renderPage()
    expect(screen.getByText("Select a project to see its domain overview.")).toBeTruthy()
    expect(svc.getSection).not.toHaveBeenCalled()
  })
})

describe("Domain Overview: header", () => {
  test("shows the domain, the market and when the data was fetched", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(screen.getByTestId("do-domain").textContent).toBe("asgeyehospital.com")
    expect(screen.getByTestId("do-market").textContent).toBe("Google India · English")
    expect(screen.queryByTestId("do-updated")).toBeNull() // "last updated" is the report bar's, once
  })
})

describe("Domain Overview: KPI cards", () => {
  test("six cards with compact numbers and exact values on hover", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(within(kpi("traffic")).getByText("100.4K").getAttribute("title")).toBe("100,412")
    expect(within(kpi("traffic")).getByText("Est. monthly visits from Google")).toBeTruthy()
    expect(within(kpi("keywords")).getByText("4.1K").getAttribute("title")).toBe("4,139")
    expect(within(kpi("value")).getByText("$24.5K")).toBeTruthy()
    expect(kpi("rank").textContent).toMatch(/352\s*\/1000/)
    expect(within(kpi("backlinks")).getByText("18.3K").getAttribute("title")).toBe("18,297")
    expect(within(kpi("refdomains")).getByText("3.9K").getAttribute("title")).toBe("3,949")
    expect(screen.getByTestId("do-kpis").children).toHaveLength(6)
  })

  test("the traffic label carries the 'estimated' hint", async () => {
    renderPage()
    await screen.findByText("100.4K")
    const hint = within(kpi("traffic")).getByRole("button", { name: "About Organic traffic" })
    expect(document.getElementById(hint.getAttribute("aria-describedby")).textContent).toBe("Estimated from rankings × CTR")
  })

  test("each card compares with the saved baseline of the range: arrow follows the value, colour follows good / bad, the label names the date", async () => {
    setReportRange("7d")
    scanSvc.saved = SNAP("2026-10-20T05:00:00Z", { etv: 80000, count: 4139, estimated_paid_traffic_cost: 30000 }, { rank: 360, backlinks: 18297, referring_domains: 4000 })
    renderPage()
    await screen.findByText("100.4K")
    const traffic = await within(kpi("traffic")).findByTestId("do-delta-traffic")
    await waitFor(() => expect(traffic.getAttribute("data-state")).toBe("up"))
    expect(traffic.getAttribute("data-tone")).toBe("good")
    expect(traffic.textContent).toMatch(/↑ Up \+20\.4K \(\+26%\) vs\. Oct 20, 2026/)
    expect(within(kpi("keywords")).getByTestId("do-delta-keywords").getAttribute("data-state")).toBe("flat") // 4,139 both times: a neutral dash
    expect(within(kpi("keywords")).getByTestId("do-delta-keywords").textContent).toMatch(/^— No change/)
    expect(within(kpi("value")).getByTestId("do-delta-value").textContent).toMatch(/−\$5,480/)
    expect(within(kpi("value")).getByTestId("do-delta-value").getAttribute("data-tone")).toBe("bad")
    expect(within(kpi("rank")).getByTestId("do-delta-rank").textContent).toMatch(/^↓ Down −8 vs\./) // a rank change has no percentage
    expect(within(kpi("refdomains")).getByTestId("do-delta-refdomains").getAttribute("data-tone")).toBe("bad")
  })

  test("no saved baseline that old: 'No comparison data', never a zero or −0", async () => {
    setReportRange("30d")
    renderPage()
    await screen.findByText("100.4K")
    await waitFor(() => expect(within(kpi("traffic")).getByTestId("do-delta-traffic").textContent).toBe("No comparison data"))
    for (const name of ["rank", "backlinks", "refdomains"]) expect(within(kpi(name)).getByText("No comparison data")).toBeTruthy()
    expect(screen.getByTestId("do-kpis").textContent).not.toMatch(/−0|-0 /)
  })

  test("a change smaller than the figure's precision is no change, not '−0 (−1.4%)'", async () => {
    setReportRange("7d")
    scanSvc.saved = SNAP("2026-10-20T05:00:00Z", { etv: 100412.4, count: 4139 }, null)
    answer({ "rank-overview": rankOverview({ organic: organic({ etv: 100412.1 }) }) })
    renderPage()
    await screen.findByText("100.4K")
    await waitFor(() => expect(within(kpi("traffic")).getByTestId("do-delta-traffic").getAttribute("data-state")).toBe("flat"))
  })

  test("Referring Domains opens the existing Referring Domains page", async () => {
    renderPage()
    await screen.findByText("100.4K")
    const link = kpi("refdomains")
    expect(link.tagName).toBe("A")
    expect(link.getAttribute("href")).toBe("/app/referring-domains")
    // Every card is a link: Organic Traffic and Traffic Value open Traffic History, Organic Keywords its page, the other three as before.
    expect(Array.from(screen.getByTestId("do-kpis").querySelectorAll("a")).map((a) => a.getAttribute("href"))).toEqual([
      "/app/traffic-history", "/app/organic-keywords", "/app/traffic-history", "/app/backlinks/overview", "/app/backlinks/overview", "/app/referring-domains",
    ])
  })

  test("paid search is a muted line, shown only when there is any", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(screen.queryByTestId("do-paid")).toBeNull()
  })

  test("paid search appears when there is paid traffic or keywords", async () => {
    answer({ "rank-overview": rankOverview({ paid: { etv: 1200, count: 35, estimated_paid_traffic_cost: 90 } }) })
    renderPage()
    expect((await screen.findByTestId("do-paid")).textContent).toMatch(/Paid search: 1\.2K est\. monthly traffic · 35 paid keywords/)
  })

  test("a missing figure is an em dash, never 0 / NaN / undefined", async () => {
    answer({ backlinks: backlinks({ rank: null, backlinks: null, referring_domains: null }) })
    renderPage()
    await screen.findByText("100.4K")
    for (const name of ["rank", "backlinks", "refdomains"]) {
      expect(within(kpi(name)).getByText("—")).toBeTruthy()
      expect(within(kpi(name)).getByTestId("do-kpi-figure").textContent).toBe("—") // the figure itself; the hint text legitimately contains digits
    }
    expect(within(kpi("rank")).queryByText("/ 1000")).toBeNull()
  })
})

describe("Domain Overview: charts", () => {
  test("the trend is plotted oldest to newest, switchable between traffic and keywords, with a table for screen readers", async () => {
    renderPage()
    await screen.findByText("100.4K")
    const group = screen.getByRole("group", { name: "Metric shown in the chart" })
    expect(within(group).getByRole("button", { name: "Traffic" }).getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(within(group).getByRole("button", { name: "Keywords" }))
    expect(within(group).getByRole("button", { name: "Keywords" }).getAttribute("aria-pressed")).toBe("true")
    expect(within(group).getByRole("button", { name: "Traffic" }).getAttribute("aria-pressed")).toBe("false")
    const table = screen.getByRole("table", { name: "Organic traffic and ranking keywords by date" })
    const months = within(table).getAllByRole("row").slice(1).map((r) => r.querySelector("th").textContent)
    // The saved months, then the current saved figures (Oct 27) as the last point: the chart ends where the cards are.
    expect(months).toEqual(["July 2026", "August 2026", "September 2026", "Oct 27, 2026"])
    expect(within(table).getAllByRole("row")[1].textContent).toMatch(/110,567.*3,758/)
    expect(screen.getByTestId("do-trend-chart").getAttribute("data-source")).toBe("monthly")
  })

  test("keyword positions: the Top 10 headline and a list of the six buckets, each a link to the matching Organic Keywords range", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(screen.getByTestId("do-top10").textContent).toBe("1,510 keywords (36.5%) are on page 1. Most sit between positions 21 and 50, so small content fixes can move many of them up.")
    const list = screen.getByRole("list", { name: "Keywords per position range" })
    const links = within(list).getAllByRole("link")
    expect(links.map((a) => a.getAttribute("aria-label"))).toEqual([
      "Positions #1: 165 keywords. Open them in Organic Keywords", "Positions #2–3: 308 keywords. Open them in Organic Keywords",
      "Positions #4–10: 1,037 keywords. Open them in Organic Keywords", "Positions #11–20: 1,017 keywords. Open them in Organic Keywords",
      "Positions #21–50: 1,173 keywords. Open them in Organic Keywords", "Positions #51–100: 439 keywords. Open them in Organic Keywords",
    ])
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/app/organic-keywords?pos=top1", "/app/organic-keywords?pos=2-3", "/app/organic-keywords?pos=4-10",
      "/app/organic-keywords?pos=11-20", "/app/organic-keywords?pos=21-50", "/app/organic-keywords?pos=51-100",
    ])
  })

})

describe("Domain Overview: the traffic chart card opens Traffic History", () => {
  test("clicking the card (title, chart area) navigates to the Traffic History page", async () => {
    renderPage()
    await screen.findByText("100.4K")
    fireEvent.click(screen.getByRole("heading", { name: "Organic traffic: last 12 months" }))
    expect(router.push).toHaveBeenLastCalledWith("/app/traffic-history")
    fireEvent.click(screen.getByTestId("do-trend-chart"))
    expect(router.push).toHaveBeenCalledTimes(2)
  })

  test("the Traffic / Keywords toggle still works and does NOT navigate", async () => {
    renderPage()
    await screen.findByText("100.4K")
    fireEvent.click(within(screen.getByRole("group", { name: "Metric shown in the chart" })).getByRole("button", { name: "Keywords" }))
    expect(within(screen.getByRole("group", { name: "Metric shown in the chart" })).getByRole("button", { name: "Keywords" }).getAttribute("aria-pressed")).toBe("true")
    expect(router.push).not.toHaveBeenCalled()
  })

  test("a visible link is the keyboard and screen-reader way in", async () => {
    renderPage()
    await screen.findByText("100.4K")
    const link = screen.getByRole("link", { name: /Full traffic history/ })
    expect(link.getAttribute("href")).toBe("/app/traffic-history")
    fireEvent.click(link)
    expect(router.push).not.toHaveBeenCalled() // the link navigates by itself; the card handler ignores clicks on links
  })

  test("the card looks clickable", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(screen.getByTestId("do-trend-card").className).toMatch(/cursor-pointer/)
  })
})

describe("Domain Overview: keyword movement strip", () => {
  test("New / Improved / Declined / Lost from the overview call", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(screen.getByTestId("do-movement-new").textContent).toBe("2.8K")
    expect(screen.getByTestId("do-movement-improved").textContent).toBe("621")
    expect(screen.getByTestId("do-movement-declined").textContent).toBe("572")
    expect(screen.getByTestId("do-movement-lost").textContent).toBe("2.4K")
    expect(screen.getByTestId("do-movement-lost").getAttribute("title")).toBe("2,423")
    const strip = screen.getByTestId("do-movement")
    for (const label of ["New", "Improved", "Declined", "Lost"]) expect(within(strip).getByText(label)).toBeTruthy()
  })
})

describe("Domain Overview: top keywords", () => {
  test("rows show position, a movement badge (▲ green, ▼ red, NEW), volume, KD, traffic and a truncated URL with the full one on hover", async () => {
    renderPage()
    await screen.findByText("asg hospital")
    const rows = within(screen.getByTestId("do-top-keywords")).getAllByRole("row").slice(1)
    expect(rows).toHaveLength(5)
    const cells = (r) => within(r).getAllByRole("cell")

    expect(cells(rows[0])[0].textContent).toBe("asg hospital/")
    expect(cells(rows[0])[1].textContent).toMatch(/1\s*New/) // NEW: no previous rank
    expect(within(rows[0]).getByTestId("do-badge-new")).toBeTruthy()
    expect(cells(rows[0])[2].textContent).toBe("74K")

    expect(within(rows[1]).getByTestId("do-badge-up").textContent).toBe("▲3")
    expect(within(rows[1]).getByTestId("do-badge-up").className).toMatch(/text-good-ink/)
    expect(cells(rows[1])[3].textContent).toBe("22")
    const url = within(rows[1]).getByRole("link")
    expect(url.textContent).toBe("/hospital/kokane-chowk-pimpri-chinchwad/")
    expect(url.getAttribute("title")).toBe("https://asgeyehospital.com/hospital/kokane-chowk-pimpri-chinchwad/")
    expect(url.className).toMatch(/truncate/)

    expect(within(rows[2]).getByTestId("do-badge-down").textContent).toBe("▼2")
    expect(within(rows[2]).getByTestId("do-badge-down").className).toMatch(/text-poor-ink/)

    // unchanged is a quiet dash; unknown claims no movement at all
    expect(within(rows[3]).getByTestId("do-badge-same").textContent).toBe("–")
    expect(within(rows[4]).queryByTestId(/do-badge/)).toBeNull()
    // missing values are dashes
    expect(cells(rows[4]).slice(2).map((c) => c.textContent)).toEqual(["—", "—", "—"])
  })

  test("the footer links to the (placeholder) organic keywords page with the total", async () => {
    renderPage()
    const link = await screen.findByRole("link", { name: /All 4,139 keywords/ })
    expect(link.getAttribute("href")).toBe("/app/organic-keywords")
  })
})

describe("Domain Overview: the backlink cards", () => {
  test("Domain Rank and Backlinks open the Backlink Overview; Referring Domains keeps its own page", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(screen.getByTestId("do-kpi-rank").getAttribute("href")).toBe("/app/backlinks/overview")
    expect(screen.getByTestId("do-kpi-rank").getAttribute("aria-label")).toBe("Domain rank: open the Backlink Overview")
    expect(screen.getByTestId("do-kpi-backlinks").getAttribute("href")).toBe("/app/backlinks/overview")
    expect(screen.getByTestId("do-kpi-refdomains").getAttribute("href")).toBe("/app/referring-domains")
    expect(screen.getByTestId("do-kpi-refdomains").getAttribute("aria-label")).toBe("Linking sites: open the Referring Domains page")
    expect(screen.getByTestId("do-kpi-traffic").getAttribute("href")).toBe("/app/traffic-history")
    expect(screen.getByTestId("do-kpi-traffic").getAttribute("aria-label")).toBe("Organic traffic: open Traffic History")
    expect(screen.getByTestId("do-kpi-value").getAttribute("href")).toBe("/app/traffic-history")
    expect(screen.getByTestId("do-kpi-keywords").getAttribute("href")).toBe("/app/organic-keywords")
    expect(screen.getByTestId("do-kpi-keywords").getAttribute("aria-label")).toBe("Organic keywords: open Organic Keywords")
  })

  test("it asks for the Backlink Overview's DEFAULT view: no parameters at all (live, no filter), so both pages share one answer", async () => {
    renderPage()
    await screen.findByText("100.4K")
    const call = svc.getSection.mock.calls.find(([, section]) => section === "backlinks")
    expect(call[2]).toEqual({ refresh: false })
  })
})

describe("Domain Overview: the Backlink overview card", () => {
  test("summarises the backlink profile from the response the cards above already use (no extra request) and links to the full page", async () => {
    answer({ backlinks: backlinks({ backlinks: 1000, referring_domains: 100, referring_domains_nofollow: 20, referring_pages: 500, referring_ips: 90, broken_backlinks: 50, backlinks_spam_score: 40, referring_links_countries: { "": 200, IN: 150, US: 50, WW: 40 }, info: { target_spam_score: 3 } }) })
    renderPage()
    const card = await screen.findByTestId("do-backlinks")
    expect(screen.getByTestId("do-bl-dofollow").textContent).toContain("80.0%")
    expect(screen.getByTestId("do-bl-spam").textContent).toContain("40")
    expect(screen.getByTestId("do-bl-spam").textContent).toContain("High")
    expect(screen.getByTestId("do-bl-broken").textContent).toContain("5.0% of links")
    expect(screen.getByTestId("do-bl-broken").querySelector("[class*='text-poor-ink']")).toBeTruthy() // broken links above 0 are red
    expect(screen.getByTestId("do-bl-pages").textContent).toContain("from 90 IPs")
    expect(screen.getByTestId("do-bl-dofollow").textContent).toContain("80 of 100 sites")
    expect(screen.getByTestId("do-backlinks-link").getAttribute("href")).toBe("/app/backlinks/overview")
    expect(svc.getSection.mock.calls.filter(([, section]) => section === "backlinks")).toHaveLength(1)
    expect(card).toBeTruthy()
  })

  test("no backlinks: says so; a failed section: the card carries its own error and Retry", async () => {
    answer({ backlinks: backlinks({ backlinks: 0 }) })
    const { unmount } = renderPage()
    expect(await screen.findByText("No backlinks found for this domain yet.")).toBeTruthy()
    unmount()
    answer({ backlinks: apiError("The data service is busy.", { status: 429 }) })
    renderPage()
    const card = (await screen.findByText("Backlink health")).closest("section")
    expect((await within(card).findByRole("alert")).textContent).toMatch(/busy/)
    expect(within(card).getByRole("button", { name: /Retry/ })).toBeTruthy()
  })
})

describe("Domain Overview: every section fails on its own", () => {
  test("a failing history call shows an inline error with Retry in the chart only; the rest still works", async () => {
    answer({ history: apiError("The data service took too long to respond. Please try again.", { status: 504, code: "PROVIDER_TIMEOUT" }) })
    renderPage()
    await screen.findByText("100.4K")
    const alert = await screen.findByRole("alert")
    expect(alert.textContent).toMatch(/took too long to respond/)
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    // everything else is intact
    expect(screen.getByTestId("do-top10")).toBeTruthy()
    expect(screen.getByTestId("do-movement")).toBeTruthy()
    expect(screen.getByText("asg hospital")).toBeTruthy()
    expect(screen.getByTestId("do-competitors-card")).toBeTruthy()
    // the headline traffic survives; only its trend is unavailable
    expect(within(kpi("traffic")).getByText("100.4K")).toBeTruthy()
    expect(within(kpi("traffic")).getByText("Comparison unavailable")).toBeTruthy()
  })

  test("Retry refetches only that section, and the section recovers", async () => {
    let healthy = false
    answer({ history: () => { if (!healthy) throw apiError("The data service is temporarily unavailable. Please try again later."); return { success: true, data: history() } } })
    renderPage()
    const retry = await within(await screen.findByTestId("do-trend-card")).findByRole("button", { name: "Retry" })
    expect(calls().filter((c) => c.section === "history")).toHaveLength(1)
    const before = calls().length
    healthy = true
    fireEvent.click(retry)
    await screen.findByTestId("do-trend-chart")
    expect(calls().slice(before).map((c) => c.section)).toEqual(["history"])
    expect(calls().slice(before).every((c) => c.refresh === false)).toBe(true)
    expect(screen.queryByRole("alert")).toBeNull()
  })

  test("a failing backlinks call affects only the three backlink cards", async () => {
    answer({ backlinks: apiError("The data service is busy. Please wait a minute and try again.", { status: 429, code: "PROVIDER_RATE_LIMITED" }) })
    renderPage()
    await screen.findByText("100.4K")
    for (const name of ["rank", "backlinks", "refdomains"]) {
      expect(within(kpi(name)).getByRole("alert").textContent).toMatch(/busy/)
      expect(within(kpi(name)).getByRole("button", { name: "Retry" })).toBeTruthy()
    }
    for (const name of ["traffic", "keywords", "value"]) expect(within(kpi(name)).queryByRole("alert")).toBeNull()
    expect(screen.getByText("asg hospital")).toBeTruthy()
  })

  test("a failing competitors or keywords call fails inside its own card", async () => {
    answer({ competitors: apiError("The data service could not process this domain.", { code: "PROVIDER_REQUEST_REJECTED" }), "ranked-keywords": apiError("The data service returned an unexpected response. Please try again.", { code: "PROVIDER_MALFORMED_RESPONSE" }) })
    renderPage()
    await screen.findByText("100.4K")
    const topKeywords = screen.getByRole("heading", { name: "Top keywords" }).closest("section")
    expect(within(topKeywords).getByRole("alert").textContent).toMatch(/unexpected response/)
    expect(screen.getByTestId("do-kpis")).toBeTruthy()
  })

  test("an offline request gets a plain connectivity message", async () => {
    answer({ history: new Error("Failed to fetch") })
    renderPage()
    expect((await screen.findByRole("alert")).textContent).toMatch(/Couldn't reach Odito/)
  })

  test("a project without a public domain gets one message, not five errors", async () => {
    const e = apiError("The project's website does not have a public domain name", { status: 422, code: "INVALID_TARGET" })
    answer(Object.fromEntries(SECTIONS.map((s) => [s, e])))
    renderPage()
    expect(await screen.findByText(/does not have a public domain name, so its overview cannot be loaded/)).toBeTruthy()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull() // retrying cannot fix the URL
    expect(screen.queryByTestId("do-kpis")).toBeNull()
  })
})

describe("Domain Overview: empty states", () => {
  test("a domain with no ranking data gets friendly messages, not broken charts", async () => {
    answer({
      "rank-overview": envelope("rank-overview", { organic: null, paid: null }),
      "history": history([]),
      "ranked-keywords": envelope("ranked-keywords", { totalCount: null, items: [] }),
      "competitors": envelope("competitors", { items: [] }),
    })
    renderPage()
    expect(await screen.findAllByText("No ranking data yet for this domain.")).toHaveLength(1) // the positions card
    expect(screen.getByText("No saved traffic for this range yet.")).toBeTruthy()
    expect(screen.getByText("No ranking keywords yet for this domain.")).toBeTruthy()
    expect(screen.getByTestId("do-competitors-empty")).toBeTruthy()
    for (const name of ["traffic", "keywords", "value"]) {
      expect(within(kpi(name)).getByText("—")).toBeTruthy()
      expect(within(kpi(name)).getByText("No ranking data yet")).toBeTruthy()
    }
    expect(screen.queryByTestId("do-trend-chart")).toBeNull()
    expect(screen.queryByTestId("do-positions-chart")).toBeNull()
    expect(screen.queryByRole("alert")).toBeNull()
  })
})

describe("Domain Overview: automatic data (no manual refresh)", () => {
  test("the page itself has no Refresh button (it is in the report bar), and it never asks the server to skip its cache", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(screen.queryByRole("button", { name: /^refresh/i })).toBeNull()
    expect(screen.queryByRole("button", { name: /update data/i })).toBeNull()
    expect(calls().every((c) => c.refresh === false)).toBe(true)
  })
})

describe("Domain Overview: a new project's data is being collected", () => {
  const notScanned = () => Object.assign(new Error("No saved results for this view yet."), { status: 404, code: "NOT_SCANNED" })
  const scan = (status) => ({ id: "s1", status, triggerType: "auto", datasets: SECTIONS.map((id) => ({ id, status: "pending" })) })
  const pageStatus = { success: true, data: { page: "domain-overview", hasData: false, datasets: SECTIONS.map((id) => ({ id, state: "missing" })), scan: null } }

  test("while the queued collection runs, 'not collected' cards say it is collecting (no Retry); once it ends they say nothing is saved", async () => {
    answer(Object.fromEntries(SECTIONS.map((s) => [s, notScanned()])))
    let current = scan("queued")
    scanSvc.status = vi.fn(async () => pageStatus)
    scanSvc.list = vi.fn(async () => ({ success: true, data: { scans: [current] } }))
    try {
      const { client } = renderPage()
      await waitFor(() => expect(screen.getAllByTestId("section-collecting").length).toBeGreaterThan(0))
      expect(screen.queryAllByRole("button", { name: /Retry/ }).map((b) => b.closest("[role=alert]")?.textContent ?? b.parentElement?.textContent)).toEqual([])
      expect(calls().every((c) => !c.refresh)).toBe(true)
      current = { ...scan("completed") }
      await act(async () => { await client.invalidateQueries({ queryKey: ["seo-scan", "p1"] }) })
      await waitFor(() => expect(screen.queryAllByTestId("section-collecting")).toHaveLength(0))
      expect(screen.getAllByRole("button", { name: /Retry/ }).length).toBeGreaterThan(0)
    } finally {
      delete scanSvc.status
      delete scanSvc.list
    }
  })
})

describe("Domain Overview: responsive layout", () => {
  test("KPI boxes fill the row at 150px or more each; paired cards sit side by side only while each can be 420px", async () => {
    renderPage()
    await screen.findByText("100.4K")
    expect(screen.getByTestId("do-kpis").style.gridTemplateColumns).toBe("repeat(auto-fit, minmax(min(150px, 100%), 1fr))")
    const pair = screen.getByTestId("do-trend-chart").closest(".grid")
    expect(pair.style.gridTemplateColumns).toBe("repeat(auto-fit, minmax(min(420px, 100%), 1fr))")
  })
})

describe("ComingSoon placeholder", () => {
  test("names the page and links back to the overview", () => {
    render(createElement(ComingSoon, { title: "Organic Keywords", description: "Every keyword." }))
    expect(screen.getByRole("heading", { name: "Organic Keywords" })).toBeTruthy()
    expect(screen.getByTestId("coming-soon").textContent).toMatch(/coming soon/)
    expect(screen.getByRole("link", { name: /Back to Domain Overview/ }).getAttribute("href")).toBe("/app/domain-overview")
  })
})
