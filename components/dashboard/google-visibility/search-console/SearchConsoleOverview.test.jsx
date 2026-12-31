import { describe, it, expect, vi } from "vitest"
import AnalyticsFilters from "@/components/dashboard/google-visibility/analytics/AnalyticsFilters"
import { render, screen, within, fireEvent } from "@testing-library/react"
import { ScKpis, ScPerformanceTable, ScTrendChart } from "./SearchConsoleOverview"
import SearchConsoleHeader from "./SearchConsoleHeader"
import { withPageHeader } from "@/test-utils/pageHeader"
import { buildKpisFromSeries } from "@/lib/searchConsoleTrends"
import {
  buildTableRows, ctrTone, deltaFor, formatMetric, opportunityTip, pagePath, tableToCsv,
} from "./performanceView"
import { csvCell } from "@/components/dashboard/referring-domains/exportCsv"

vi.mock("recharts", () => {
  const Pass = ({ children }) => <div>{children}</div>
  return {
    ResponsiveContainer: Pass, AreaChart: Pass, Area: () => null, CartesianGrid: () => null,
    XAxis: () => null, YAxis: () => null, Tooltip: () => null,
  }
})

const series = Array.from({ length: 8 }, (_, i) => ({
  date: `2026-11-${String(i + 1).padStart(2, "0")}`,
  clicks: i < 4 ? 10 : 20,
  impressions: 1000,
  ctr: i < 4 ? 0.01 : 0.02,
  position: i < 4 ? 20 : 10,
}))

describe("performanceView helpers", () => {
  it("prints metrics honestly, with a dash for a missing figure", () => {
    expect(formatMetric("clicks", 3240)).toBe("3,240")
    expect(formatMetric("impressions", 89000)).toBe("89K")
    expect(formatMetric("ctr", 0.0364)).toBe("3.6%")
    expect(formatMetric("position", 18.44)).toBe("18.4")
    expect(formatMetric("clicks", null)).toBe("—")
    expect(formatMetric("ctr", undefined)).toBe("—")
  })

  it("bands CTR by the reference legend", () => {
    expect(ctrTone(0.05)).toBe("good")
    expect(ctrTone(0.03)).toBe("good")
    expect(ctrTone(0.02)).toBe("fair")
    expect(ctrTone(0.004)).toBe("poor")
    expect(ctrTone(null)).toBeNull()
  })

  it("words the change against the first half, never a previous period", () => {
    const [clicks, , , position] = buildKpisFromSeries(series)
    expect(deltaFor(clicks)).toEqual({ text: "▲ 100% vs first half", good: true })
    expect(deltaFor(position).text).toMatch(/better$/)
    expect(deltaFor(null)).toBeNull()
  })

  it("flags only rows with real volume and a real gap", () => {
    expect(opportunityTip({ impressions: 9000, ctr: 0.005, position: 6 })).toMatch(/rewrite the title/)
    expect(opportunityTip({ impressions: 9000, ctr: 0.05, position: 15 })).toMatch(/page 1/)
    expect(opportunityTip({ impressions: 500, ctr: 0.001, position: 30 })).toBe("")
    expect(opportunityTip({ impressions: null, ctr: null, position: null })).toBe("")
  })

  it("shows a page as its path and keeps the full URL as the title", () => {
    expect(pagePath("https://example.com/a/b/?x=1")).toBe("/a/b/?x=1")
    expect(pagePath("")).toBe("—")
    const [row] = buildTableRows("pages", { pages: [{ page_url: "https://example.com/a/", clicks: 5, impressions: 50, ctr: 0.1, position: 2 }] })
    expect(row.label).toBe("/a/")
    expect(row.title).toBe("https://example.com/a/")
  })

  it("sorts by clicks and builds a CSV with empty cells for missing figures", () => {
    const rows = buildTableRows("queries", {
      queries: [
        { dimension_value: "small", clicks: 1, impressions: 10, ctr: 0.1, position: 4.26 },
        { dimension_value: "big", clicks: 9, impressions: 90, ctr: 0.1, position: 1.04 },
        { dimension_value: "=evil", clicks: 3 },
      ],
    })
    expect(rows.map((r) => r.label)).toEqual(["big", "=evil", "small"])
    const csv = tableToCsv("queries", rows, csvCell).split("\r\n")
    expect(csv[0]).toBe("Query,Clicks,Impressions,CTR (%),Average position")
    expect(csv[1]).toBe("big,9,90,10,1")
    expect(csv[2]).toBe("'=evil,3,,,")
    expect(csv[3]).toBe("small,1,10,10,4.3")
  })

  it("labels device and country rows and gives them no edit hint", () => {
    const big = { clicks: 2, impressions: 90000, ctr: 0.0001, position: 25 }
    const [d] = buildTableRows("devices", { devices: [{ dimension_value: "MOBILE", ...big }] })
    const [c] = buildTableRows("countries", { countries: [{ dimension_value: "ind", ...big }] })
    expect(d.label).toBe("Mobile")
    expect(c.label).toBe("India")
    expect(d.tip).toBe("")
    expect(c.tip).toBe("")
    expect(buildTableRows("queries", { queries: [{ dimension_value: "q", ...big }] })[0].tip).not.toBe("")
  })
})

describe("ScKpis", () => {
  it("renders the four metric boxes and the pressed one says it is showing", () => {
    const onPick = vi.fn()
    render(<ScKpis kpis={buildKpisFromSeries(series)} metric="impressions" onPick={onPick} />)
    expect(screen.getByTestId("sc-kpi-clicks").textContent).toContain("Clicks")
    expect(screen.getByTestId("sc-kpi-impressions").getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByTestId("sc-kpi-impressions").textContent).toContain("Showing")
    expect(screen.getByTestId("sc-kpi-ctr").getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(screen.getByTestId("sc-kpi-position"))
    expect(onPick).toHaveBeenCalledWith("position")
  })

  it("draws nothing before there is a series", () => {
    const { container } = render(<ScKpis kpis={[]} metric="clicks" onPick={() => {}} />)
    expect(container.innerHTML).toBe("")
  })
})

describe("ScPerformanceTable", () => {
  const rows = buildTableRows("queries", {
    queries: [
      { dimension_value: "krishna eye care", clicks: 1180, impressions: 9800, ctr: 0.12, position: 1.1 },
      { dimension_value: "staphyloma", clicks: 74, impressions: 11200, ctr: 0.0066, position: 9.6 },
    ],
  })

  it("shows the CTR pill, position and the opportunity hint on the right rows", () => {
    render(<ScPerformanceTable tab="queries" onTab={() => {}} rows={rows} loading={false} />)
    const [first, second] = screen.getAllByTestId("sc-row")
    expect(within(first).getByText("12.0%")).toBeTruthy()
    expect(within(first).queryByTestId("sc-tip")).toBeNull()
    expect(within(second).getByText("0.7%")).toBeTruthy()
    expect(within(second).getByTestId("sc-tip").textContent).toContain("rewrite the title")
    expect(screen.getByTestId("sc-foot").textContent).toContain("1 row has a quick opportunity")
  })

  it("switches the group through the segmented control", () => {
    const onTab = vi.fn()
    render(<ScPerformanceTable tab="queries" onTab={onTab} rows={rows} loading={false} />)
    expect(screen.getByRole("button", { name: "Queries" }).getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(screen.getByRole("button", { name: "Countries" }))
    expect(onTab).toHaveBeenCalledWith("countries")
  })

  it("explains an empty tab instead of showing zeros", () => {
    render(<ScPerformanceTable tab="pages" onTab={() => {}} rows={[]} loading={false} />)
    expect(screen.getByText(/No page data yet/i)).toBeTruthy()
    expect(screen.queryByTestId("sc-row")).toBeNull()
  })
})

describe("ScTrendChart", () => {
  it("titles the chart after the pressed box and says so when there is no data", () => {
    render(<ScTrendChart series={[]} metric="ctr" range="30" loading={false} />)
    expect(screen.getByRole("heading", { name: "Click-through rate per day" })).toBeTruthy()
    expect(screen.getByText(/No performance data for this range yet/i)).toBeTruthy()
  })

  it("changes the date range", () => {
    const onRange = vi.fn()
    render(<AnalyticsFilters range="30" onRangeChange={onRange} />)
    fireEvent.click(screen.getByRole("button", { name: "90 days" }))
    expect(onRange).toHaveBeenCalledWith("90")
  })
})

describe("SearchConsoleHeader", () => {
  it("sends the title, breadcrumb, property and actions to the shell header", () => {
    const onExport = vi.fn()
    render(withPageHeader(
      <SearchConsoleHeader
        connected siteUrl="sc-domain:example.com" lastSyncedAt={new Date().toISOString()} rangeLabel="Last 30 days"
        exportDisabled={false} onSync={() => {}} onChangeSite={() => {}} onExport={onExport}
      />
    ))
    expect(screen.getByRole("heading", { name: "Search Console" })).toBeTruthy()
    expect(screen.getByTestId("page-header-breadcrumb").textContent).toContain("Dashboard / SEO / Google data")
    expect(screen.getByTestId("sc-property").textContent).toContain("sc-domain:example.com")
    fireEvent.click(screen.getByTestId("sc-export"))
    expect(onExport).toHaveBeenCalled()
  })

  it("shows only the connection before a property is chosen", () => {
    render(withPageHeader(<SearchConsoleHeader connected />))
    expect(screen.getByTestId("sc-meta").textContent).toContain("Connected")
    expect(screen.queryByTestId("sc-refresh")).toBeNull()
  })

  it("disables Export CSV when the table has no rows", () => {
    render(withPageHeader(<SearchConsoleHeader connected siteUrl="sc-domain:example.com" exportDisabled onExport={() => {}} />))
    expect(screen.getByTestId("sc-export").disabled).toBe(true)
  })
})
