import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { BpKpis, BpAttention, BpMonthly, BpCompleteness } from "./BusinessProfileOverview"
import BusinessProfileTabs from "./BusinessProfileTabs"
import BusinessProfileHeader from "./BusinessProfileHeader"
import { withPageHeader } from "@/test-utils/pageHeader"
import { awaitingReply, completeness, deltaText, halfTrend, monthlyRows, monthlyToCsv, profileViews, totalActions } from "./profileView"
import { csvCell } from "@/components/dashboard/referring-domains/exportCsv"

const day = (date, o = {}) => ({ date, search: 0, maps: 0, clicks: 0, calls: 0, directions: 0, bookings: 0, ...o })
const SERIES = [
  day("2026-06-10", { search: 10, maps: 5, clicks: 2, calls: 1, directions: 1 }),
  day("2026-07-10", { search: 20, maps: 8, clicks: 4, calls: 2, directions: 2 }),
  day("2026-08-10", { search: 15, maps: 6, clicks: 3, calls: 1, directions: 1 }),
  day("2026-09-10", { search: 30, maps: 10, clicks: 6, calls: 3, directions: 3 }),
  day("2026-10-10", { search: 40, maps: 12, clicks: 9, calls: 5, directions: 4 }),
  day("2026-10-20", { search: 40, maps: 12, clicks: 9, calls: 5, directions: 4 }),
  day("2026-11-02", { search: 5, maps: 1, clicks: 1, calls: 0, directions: 0 }),
]

describe("profileView helpers", () => {
  it("compares the second half of a range with the first half", () => {
    expect(halfTrend([day("a", { calls: 2 }), day("b", { calls: 2 }), day("c", { calls: 4 }), day("d", { calls: 4 })], ["calls"])).toEqual({ pct: 100, good: true })
    expect(halfTrend([day("a", { calls: 4 }), day("b", { calls: 1 })], ["calls"]).good).toBe(false)
    expect(halfTrend([], ["calls"])).toBeNull()
    expect(halfTrend([day("a"), day("b")], ["calls"])).toBeNull()
    expect(deltaText({ pct: 12.4, good: true }).text).toBe("▲ 12% vs first half")
    expect(deltaText(null)).toBeNull()
  })

  it("adds Search and Maps into profile views, and keeps a missing total missing", () => {
    expect(profileViews({ search: 210, maps: 60 })).toBe(270)
    expect(profileViews(null)).toBeNull()
    expect(profileViews({})).toBeNull()
    expect(totalActions({ clicks: 26, calls: 9, directions: 8, bookings: 0 })).toBe(43)
    expect(totalActions(null)).toBeNull()
  })

  it("counts reviews waiting for a reply only from real figures", () => {
    expect(awaitingReply({ syncedReviewCount: 52, repliedCount: 38 })).toBe(14)
    expect(awaitingReply({ totalReviewCount: 10, repliedCount: 12 })).toBe(0)
    expect(awaitingReply({ syncedReviewCount: 52 })).toBeNull()
    expect(awaitingReply({ available: false, syncedReviewCount: 5, repliedCount: 1 })).toBeNull()
    expect(awaitingReply(undefined)).toBeNull()
  })

  it("groups days into the last months, newest first, with bars against each column's best month", () => {
    const rows = monthlyRows(SERIES, { today: new Date(2026, 10, 15) })
    expect(rows.map((r) => r.label)).toEqual(["Nov 2026", "Oct 2026", "Sep 2026", "Aug 2026", "Jul 2026"])
    expect(rows[0].partial).toBe(true)
    expect(rows[1].partial).toBe(false)
    const oct = rows[1].cells.find((c) => c.key === "search")
    expect(oct.value).toBe(80)
    expect(oct.width).toBe(100)
    expect(rows[2].cells.find((c) => c.key === "search").width).toBe(38)
    expect(monthlyRows([])).toEqual([])
  })

  it("writes the monthly CSV with a month-in-progress flag", () => {
    const csv = monthlyToCsv(monthlyRows(SERIES, { today: new Date(2026, 10, 15) }), csvCell).split("\r\n")
    expect(csv[0]).toBe("Month,Search views,Maps views,Website clicks,Calls,Directions,Month in progress")
    expect(csv[1]).toBe("Nov 2026,5,1,1,0,0,yes")
  })

  it("scores completeness from what the profile reports and leaves out what it cannot see", () => {
    const full = completeness({
      details: {
        regularHours: [{ openDay: "MONDAY" }, { openDay: "TUESDAY" }], phone: "1", website: "x.com",
        primaryCategory: "Eye clinic", secondaryCategories: ["Optician"], description: "x".repeat(300),
        address: "Sion", hasVoiceOfMerchant: true,
      },
      mediaTotal: 12,
    })
    expect(full.items.map((i) => i.key)).toEqual(["hours", "contact", "categories", "description", "address", "verified", "photos"])
    expect(full.items.every((i) => i.status === "ok")).toBe(true)
    expect(full.percent).toBe(100)

    const thin = completeness({ details: { regularHours: null, phone: "1", primaryCategory: "Eye clinic", description: "short", serviceArea: {} } })
    expect(thin.items.map((i) => [i.key, i.status])).toEqual([
      ["hours", "miss"], ["contact", "part"], ["categories", "part"], ["description", "part"], ["address", "part"],
    ])
    expect(thin.percent).toBe(Math.round(((0 + 0.5 * 4) / 5) * 100))
    expect(completeness({})).toEqual({ items: [], percent: null })
  })
})

describe("BpKpis", () => {
  const totals = { search: 210, maps: 60, clicks: 26, calls: 9, directions: 8 }
  const series = [day("a", { calls: 2, clicks: 1 }), day("b", { calls: 2, clicks: 1 }), day("c", { calls: 4, clicks: 3 }), day("d", { calls: 4, clicks: 3 })]

  it("shows rating (linking to Reviews) and the four range totals with their change", () => {
    render(<BpKpis rating={4.8} reviewCount={52} totals={totals} series={series} loading={false} />)
    const rating = screen.getByTestId("bp-kpi-rating")
    expect(rating.textContent).toContain("4.8")
    expect(rating.textContent).toContain("52 Google reviews")
    expect(rating.getAttribute("href")).toBe("/app/google-visibility/business-profile/reviews")
    expect(screen.getByTestId("bp-kpi-views").textContent).toContain("270")
    expect(screen.getByTestId("bp-kpi-views").textContent).toContain("210 Search · 60 Maps")
    expect(screen.getByTestId("bp-kpi-calls").textContent).toContain("▲ 100% vs first half")
  })

  it("shows dashes, not zeros, when Google returned nothing", () => {
    render(<BpKpis rating={undefined} reviewCount={undefined} totals={undefined} series={undefined} loading={false} />)
    expect(screen.getByTestId("bp-kpi-rating").textContent).toContain("—")
    expect(screen.getByTestId("bp-kpi-rating").textContent).toContain("Reviews unavailable")
    expect(screen.getByTestId("bp-kpi-views").textContent).toContain("—")
    expect(screen.getByTestId("bp-kpi-calls").textContent).toContain("—")
  })
})

describe("BpAttention", () => {
  it("shows the waiting-reviews card only when there are some", () => {
    const { container, rerender } = render(<BpAttention awaiting={14} />)
    expect(screen.getByTestId("bp-awaiting").textContent).toBe("14")
    expect(screen.getByText("reviews waiting for a reply")).toBeTruthy()
    rerender(<BpAttention awaiting={1} />)
    expect(screen.getByText("review waiting for a reply")).toBeTruthy()
    rerender(<BpAttention awaiting={0} />)
    expect(container.innerHTML).toBe("")
    rerender(<BpAttention awaiting={null} />)
    expect(container.innerHTML).toBe("")
  })
})

describe("BpMonthly and BpCompleteness", () => {
  it("lists months newest first and marks the one in progress", () => {
    render(<BpMonthly rows={monthlyRows(SERIES, { today: new Date(2026, 10, 15) })} loading={false} />)
    const rows = screen.getAllByTestId("bp-month-row")
    expect(rows).toHaveLength(5)
    expect(rows[0].textContent).toContain("Nov 2026")
    expect(rows[0].textContent).toContain("so far")
    expect(rows[1].textContent).toContain("80")
  })

  it("says so when there are no months yet", () => {
    render(<BpMonthly rows={[]} loading={false} />)
    expect(screen.getByText(/No monthly figures yet/)).toBeTruthy()
  })

  it("shows each item with its status and the overall score", () => {
    const c = completeness({ details: { regularHours: [{ openDay: "MONDAY" }], phone: "1", website: "x", primaryCategory: "A", secondaryCategories: [], description: "", address: "Sion" } })
    render(<BpCompleteness items={c.items} percent={c.percent} />)
    const items = screen.getAllByTestId("bp-item")
    expect(items[0].textContent).toContain("Complete")
    expect(items.find((i) => i.textContent.includes("Description")).textContent).toContain("Missing")
    expect(items.find((i) => i.textContent.includes("Categories")).textContent).toContain("Partly")
    expect(screen.getByTestId("bp-completeness-score").textContent).toContain(`${c.percent}%`)
  })

  it("draws nothing when there is nothing readable", () => {
    const { container } = render(<BpCompleteness items={[]} percent={null} />)
    expect(container.innerHTML).toBe("")
  })
})

describe("BusinessProfileTabs", () => {
  it("marks the current section and shows badges only where given", () => {
    render(<BusinessProfileTabs current="overview" badges={{ overview: "43 actions", reviews: "52", posts: null }} />)
    expect(screen.getByTestId("bp-tab-overview").getAttribute("aria-current")).toBe("page")
    expect(screen.getByTestId("bp-tab-overview").textContent).toContain("43 actions")
    expect(screen.getByTestId("bp-tab-reviews").getAttribute("aria-current")).toBeNull()
    expect(screen.getByTestId("bp-tab-reviews").textContent).toContain("52")
    expect(screen.getByTestId("bp-tab-posts").textContent).toBe("Posts")
    expect(screen.getByTestId("bp-tab-posts").getAttribute("href")).toBe("/app/google-visibility/business-profile/posts")
  })
})

describe("BusinessProfileHeader", () => {
  it("sends the title, breadcrumb, business line and actions to the shell header", () => {
    const onExport = vi.fn()
    render(withPageHeader(
      <BusinessProfileHeader
        connected businessName="Krishna Eye Centre" category="Eye care clinic" currentLocation="Sion, Mumbai"
        lastSyncedAt={new Date().toISOString()} mapsUrl="https://maps.google.com/x" onSync={() => {}} onChangeLocation={() => {}}
        onExport={onExport} exportDisabled={false}
      />
    ))
    expect(screen.getByRole("heading", { name: "Business Profile" })).toBeTruthy()
    expect(screen.getByTestId("page-header-breadcrumb").textContent).toContain("Dashboard / SEO / Google data")
    expect(screen.getByTestId("bp-meta").textContent).toContain("Krishna Eye Centre · Eye care clinic · Sion, Mumbai")
    fireEvent.click(screen.getByTestId("bp-export"))
    expect(onExport).toHaveBeenCalled()
  })

  it("shows only the connection before a location is chosen", () => {
    render(withPageHeader(<BusinessProfileHeader connected />))
    expect(screen.getByTestId("bp-meta").textContent).toContain("Connected")
    expect(screen.queryByTestId("bp-refresh")).toBeNull()
  })

  it("disables Export CSV when there are no months", () => {
    render(withPageHeader(<BusinessProfileHeader connected businessName="B" onExport={() => {}} exportDisabled />))
    expect(screen.getByTestId("bp-export").disabled).toBe(true)
  })
})
