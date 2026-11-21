import { describe, it, expect, vi } from "vitest"
import { render, screen, within, fireEvent } from "@testing-library/react"
import { AnKpis, AnInsight, AnChannels, AnDevices, AnActions, AnLandingPages } from "./AnalyticsOverview"
import AnalyticsHeader from "./AnalyticsHeader"
import { withPageHeader } from "@/test-utils/pageHeader"
import {
  actionRows, analyticsToCsv, channelBoxes, channelRows, deviceRows, engagementTone, insightSentence, landingRows, trendText, visitorsDelta,
} from "./analyticsView"
import { csvCell } from "@/components/dashboard/referring-domains/exportCsv"

const CHANNELS = [
  { key: "direct", label: "Direct", users: 2410, sessions: 3000, engagementRate: 0.5, conversions: 12 },
  { key: "organic", label: "Organic Search", users: 6120, sessions: 7000, engagementRate: 0.62, conversions: 40 },
  { key: "referral", label: "Referral", users: 980, sessions: 1000, engagementRate: 0.3, conversions: 1 },
]
const DEVICES = [
  { key: "desktop", label: "Desktop", value: 3340 },
  { key: "mobile", label: "Mobile", value: 6180 },
  { key: "tablet", label: "Tablet", value: 292 },
]

describe("analyticsView helpers", () => {
  it("ranks channels by users and works out each share", () => {
    const rows = channelRows(CHANNELS)
    expect(rows.map((r) => r.label)).toEqual(["Organic Search", "Direct", "Referral"])
    expect(Math.round(rows[0].share)).toBe(64)
    expect(rows.reduce((t, r) => t + r.share, 0)).toBeCloseTo(100, 5)
  })

  it("folds channels beyond the box limit into Other channels so the boxes still add up", () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ key: `c${i}`, label: `C${i}`, users: 100 - i * 10 }))
    const boxes = channelBoxes(channelRows(many))
    expect(boxes).toHaveLength(4)
    expect(boxes[3].label).toBe("Other channels")
    expect(boxes.reduce((t, b) => t + b.users, 0)).toBe(many.reduce((t, c) => t + c.users, 0))
  })

  it("keeps a missing figure missing, never 0", () => {
    const [row] = channelRows([{ key: "x", label: "X" }])
    expect(row.users).toBeNull()
    expect(row.share).toBeNull()
    expect(landingRows([{ pagePath: "/a" }])[0].engagementRate).toBeNull()
    expect(engagementTone(null)).toBeNull()
  })

  it("bands engagement by the reference legend", () => {
    expect(engagementTone(0.6)).toBe("good")
    expect(engagementTone(0.45)).toBe("fair")
    expect(engagementTone(0.2)).toBe("poor")
  })

  it("writes the summary only from figures it has", () => {
    const channels = channelRows(CHANNELS)
    const devices = deviceRows(DEVICES)
    expect(insightSentence(channels, devices)).toBe("Organic Search brings 64% of your visitors, and 63% of sessions are on a phone.")
    expect(insightSentence([], [])).toBe("")
    expect(insightSentence(channels.slice(0, 1), [])).toBe("")
    expect(insightSentence([], devices)).toBe("63% of sessions are on a phone.")
  })

  it("words changes honestly", () => {
    expect(visitorsDelta({ trend: 9 })).toEqual({ text: "▲ 9.0% vs first half", good: true })
    expect(visitorsDelta({ trend: -12.4 }).text).toBe("▼ 12% vs first half")
    expect(visitorsDelta(null)).toBeNull()
    expect(trendText(null).text).toBe("—")
    expect(trendText(0).text).toBe("No change")
  })

  it("builds one CSV with a block per table and neutralised formulas", () => {
    const csv = analyticsToCsv({
      channels: channelRows(CHANNELS),
      devices: deviceRows(DEVICES),
      pages: landingRows([{ pagePath: "=bad", activeUsers: 5, pageViews: 9, engagementRate: 0.5 }]),
    }, csvCell).split("\r\n")
    expect(csv[0]).toBe("Channels")
    expect(csv[1]).toBe("Channel,Users,Share (%),Sessions,Engagement rate (%),Conversions")
    expect(csv[2].startsWith("Organic Search,6120,")).toBe(true)
    expect(csv).toContain("Devices")
    expect(csv).toContain("'=bad,5,9,50")
    expect(analyticsToCsv({ channels: [], devices: [], pages: [] }, csvCell)).toBe("")
  })
})

describe("AnKpis", () => {
  it("shows Visitors and one box per channel", () => {
    render(<AnKpis visitors={9510} visitorsKpi={{ trend: 9 }} channels={channelRows(CHANNELS)} loading={false} />)
    expect(screen.getByTestId("an-kpi-visitors").textContent).toContain("9,510")
    expect(screen.getByTestId("an-kpi-visitors").textContent).toContain("▲ 9.0% vs first half")
    expect(screen.getByTestId("an-kpi-organic").textContent).toContain("64% of visitors")
    expect(screen.getByTestId("an-kpi-direct").textContent).toContain("2,410")
  })

  it("shows a dash for Visitors when the total is unknown", () => {
    render(<AnKpis visitors={null} visitorsKpi={null} channels={channelRows(CHANNELS)} loading={false} />)
    expect(screen.getByTestId("an-kpi-visitors").textContent).toContain("—")
  })

  it("draws nothing when there is no data at all", () => {
    const { container } = render(<AnKpis visitors={null} visitorsKpi={null} channels={[]} loading={false} />)
    expect(container.innerHTML).toBe("")
  })
})

describe("AnInsight", () => {
  it("renders the sentence, and nothing when empty", () => {
    const { container, rerender } = render(<AnInsight text="Organic brings 60%." />)
    expect(screen.getByTestId("an-insight").textContent).toContain("Organic brings 60%.")
    rerender(<AnInsight text="" />)
    expect(container.innerHTML).toBe("")
  })
})

describe("tables", () => {
  it("lists channels with their share, engagement and conversions", () => {
    render(<AnChannels rows={channelRows(CHANNELS)} loading={false} />)
    const rows = screen.getAllByTestId("an-channel-row")
    expect(rows).toHaveLength(3)
    expect(within(rows[0]).getByText("Organic Search")).toBeTruthy()
    expect(within(rows[0]).getByText("62.0%")).toBeTruthy()
    expect(within(rows[0]).getByText("40")).toBeTruthy()
  })

  it("explains empty sections instead of showing zeros", () => {
    render(<><AnChannels rows={[]} loading={false} /><AnDevices rows={[]} loading={false} /><AnActions rows={[]} loading={false} /><AnLandingPages rows={[]} loading={false} /></>)
    expect(screen.getByText("No channel data yet.")).toBeTruthy()
    expect(screen.getByText("No device data yet.")).toBeTruthy()
    expect(screen.getByText(/No key actions are being reported/)).toBeTruthy()
    expect(screen.getByText("No page data yet.")).toBeTruthy()
    expect(screen.queryByTestId("an-channel-row")).toBeNull()
  })

  it("shows device shares of sessions", () => {
    render(<AnDevices rows={deviceRows(DEVICES)} loading={false} />)
    const rows = screen.getAllByTestId("an-device-row")
    expect(rows[0].textContent).toContain("Mobile")
    expect(rows[0].textContent).toContain("63%")
  })

  it("shows key actions with their change", () => {
    render(<AnActions rows={actionRows([{ key: "leads", label: "Leads", count: 64, trend: 10 }, { key: "forms", label: "Form Submissions", count: 9, trend: -5 }])} loading={false} />)
    const rows = screen.getAllByTestId("an-action-row")
    expect(rows[0].textContent).toContain("Leads")
    expect(rows[0].textContent).toContain("▲ 10%")
    expect(rows[1].textContent).toContain("▼ 5.0%")
  })

  it("bands landing page engagement and sorts by visitors", () => {
    render(<AnLandingPages rows={landingRows([
      { pagePath: "/low", activeUsers: 10, pageViews: 12, engagementRate: 0.2 },
      { pagePath: "/high", activeUsers: 90, pageViews: 100, engagementRate: 0.7 },
    ])} loading={false} />)
    const rows = screen.getAllByTestId("an-page-row")
    expect(rows[0].textContent).toContain("/high")
    expect(rows[0].textContent).toContain("70.0%")
    expect(rows[1].textContent).toContain("20.0%")
  })
})

describe("AnalyticsHeader", () => {
  it("sends the title, breadcrumb, property, range and actions to the shell header", () => {
    const onExport = vi.fn()
    render(withPageHeader(
      <AnalyticsHeader
        connected propertyName="Krishna GA4" lastSyncedAt={new Date().toISOString()} rangeLabel="Last 30 days"
        exportDisabled={false} onSync={() => {}} onChangeProperty={() => {}} onExport={onExport} gaPropertyUrl="https://analytics.google.com/x"
      />
    ))
    expect(screen.getByRole("heading", { name: "Analytics" })).toBeTruthy()
    expect(screen.getByTestId("page-header-breadcrumb").textContent).toContain("Dashboard / SEO / Google data")
    expect(screen.getByTestId("an-property").textContent).toBe("Krishna GA4")
    expect(screen.getByTestId("an-meta").textContent).toContain("Last 30 days")
    fireEvent.click(screen.getByTestId("an-export"))
    expect(onExport).toHaveBeenCalled()
  })

  it("shows only the connection before a property is chosen", () => {
    render(withPageHeader(<AnalyticsHeader connected />))
    expect(screen.getByTestId("an-meta").textContent).toContain("Connected")
    expect(screen.queryByTestId("an-refresh")).toBeNull()
  })

  it("disables Export CSV when there is nothing to export", () => {
    render(withPageHeader(<AnalyticsHeader connected propertyName="P" exportDisabled onExport={() => {}} />))
    expect(screen.getByTestId("an-export").disabled).toBe(true)
  })
})
