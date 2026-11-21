import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, within, fireEvent, cleanup } from "@testing-library/react"
import { RvKpis, RvDistribution, RvTopics, RvTable } from "./ReviewsList"
import ReviewsHeader, { ViewTabs } from "./ReviewsHeader"
import { withPageHeader } from "@/test-utils/pageHeader"
import { distributionRows, reviewBoxes, reviewRow, reviewsTotal, topicRows } from "./reviewsView"

afterEach(cleanup)

const RATING = { averageRating: 4.8, totalReviewCount: 52, syncedReviewCount: 52, repliedCount: 38, distribution: { 5: 46, 4: 4, 3: 0, 2: 1, 1: 1 } }

describe("reviewsView helpers", () => {
  it("works the five boxes out from the rating endpoint", () => {
    expect(reviewBoxes(RATING)).toEqual({ average: 4.8, googleTotal: 52, total: 52, replied: 38, waiting: 14, low: 2, replyRate: 73 })
  })

  it("never turns missing figures into zeros", () => {
    const b = reviewBoxes({ averageRating: 4.5 })
    expect(b).toMatchObject({ average: 4.5, total: null, replied: null, waiting: null, low: null, replyRate: null })
    expect(reviewBoxes(null).average).toBeNull()
    expect(reviewsTotal({ totalReviewCount: 9 })).toBe(9)
    expect(reviewsTotal({ syncedReviewCount: 7, totalReviewCount: 9 })).toBe(7)
  })

  it("scales rating bars against the biggest row and skips an empty breakdown", () => {
    const rows = distributionRows(RATING.distribution)
    expect(rows.map((r) => r.stars)).toEqual([5, 4, 3, 2, 1])
    expect(rows[0].width).toBe(100)
    expect(rows[1].width).toBe(9)
    expect(rows[2].width).toBe(0)
    expect(rows[4].tone).toBe("poor")
    expect(distributionRows({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 })).toBeNull()
    expect(distributionRows(undefined)).toBeNull()
  })

  it("lists the most mentioned topics with their dominant tone", () => {
    const rows = topicRows({
      status: "ok",
      items: [
        { id: "a", name: "Waiting time", reviewCount: 5, positivePercent: 10, negativePercent: 70 },
        { id: "b", name: "Caring doctors", reviewCount: 21, positivePercent: 90, negativePercent: 0 },
        { id: "c", name: "Billing", reviewCount: 2, positivePercent: 50, negativePercent: 50 },
      ],
    })
    expect(rows.map((r) => [r.name, r.label])).toEqual([["Caring doctors", "Positive"], ["Waiting time", "Negative"], ["Billing", "Mixed"]])
    expect(topicRows({ status: "insufficient", items: [] })).toEqual([])
    expect(topicRows(null)).toEqual([])
  })

  it("classifies a review row", () => {
    expect(reviewRow({ star_rating: 2 }).edge).toBe("poor")
    expect(reviewRow({ star_rating: 3 }).edge).toBe("fair")
    expect(reviewRow({ star_rating: 5, reply: { comment: "Thanks" } })).toMatchObject({ replied: true, edge: "good", starText: "★★★★★" })
    expect(reviewRow({ star_rating: 4 })).toMatchObject({ replied: false, edge: "blue", starText: "★★★★☆" })
  })
})

describe("RvKpis", () => {
  const boxes = reviewBoxes(RATING)
  it("shows the five boxes and wires the two filter boxes", () => {
    const onShowAll = vi.fn(), onToggleWaiting = vi.fn()
    render(<RvKpis boxes={boxes} loading={false} allActive waitingActive={false} onShowAll={onShowAll} onToggleWaiting={onToggleWaiting} />)
    expect(screen.getByTestId("rv-kpi-average").textContent).toContain("4.8")
    expect(screen.getByTestId("rv-kpi-average").getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByTestId("rv-kpi-total").textContent).toContain("52")
    expect(screen.getByTestId("rv-kpi-waiting").textContent).toContain("14")
    expect(screen.getByTestId("rv-kpi-low").textContent).toContain("3 stars or less")
    expect(screen.getByTestId("rv-kpi-rate").textContent).toContain("73%")
    expect(screen.getByTestId("rv-kpi-rate").textContent).toContain("38 of 52 answered")
    fireEvent.click(screen.getByTestId("rv-kpi-waiting"))
    expect(onToggleWaiting).toHaveBeenCalled()
    fireEvent.click(screen.getByTestId("rv-kpi-average"))
    expect(onShowAll).toHaveBeenCalled()
    expect(screen.getByTestId("rv-kpi-low").getAttribute("aria-pressed")).toBeNull()
  })

  it("shows dashes when the endpoint returned nothing", () => {
    render(<RvKpis boxes={reviewBoxes(null)} loading={false} allActive={false} waitingActive={false} onShowAll={() => {}} onToggleWaiting={() => {}} />)
    expect(screen.getByTestId("rv-kpi-average").textContent).toContain("—")
    expect(screen.getByTestId("rv-kpi-waiting").textContent).toContain("—")
    expect(screen.getByTestId("rv-kpi-rate").textContent).toContain("—")
  })
})

describe("RvDistribution and RvTopics", () => {
  it("makes each rating row a filter button", () => {
    const onSelect = vi.fn()
    render(<RvDistribution distribution={RATING.distribution} loading={false} selected="4" onSelect={onSelect} />)
    expect(screen.getByTestId("rv-dist-4").getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByTestId("rv-dist-5").getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(screen.getByTestId("rv-dist-5"))
    expect(onSelect).toHaveBeenCalledWith("5")
  })

  it("explains an empty breakdown and empty topics", () => {
    render(<><RvDistribution distribution={null} loading={false} selected="all" onSelect={() => {}} /><RvTopics topics={[]} loading={false} /></>)
    expect(screen.getByText("No rating breakdown yet.")).toBeTruthy()
    expect(screen.getByText("No recurring topics found yet.")).toBeTruthy()
  })

  it("lists topics with tone pills", () => {
    render(<RvTopics topics={topicRows({ status: "ok", items: [{ id: "a", name: "Clean clinic", reviewCount: 11, positivePercent: 80, negativePercent: 5 }] })} loading={false} />)
    const [row] = screen.getAllByTestId("rv-topic")
    expect(row.textContent).toContain("Clean clinic")
    expect(row.textContent).toContain("11")
    expect(row.textContent).toContain("Positive")
  })
})

describe("RvTable", () => {
  const reviews = [
    { google_review_id: "r1", reviewer_name: "Priya S.", star_rating: 5, comment: "Dr Kothari explained everything patiently.", review_create_time: "2026-11-01T10:00:00Z" },
    { google_review_id: "r2", reviewer_name: "Ramesh K.", star_rating: 2, comment: "Long wait.", review_create_time: "2026-10-01T10:00:00Z", reply: { comment: "Sorry about that.", update_time: "2026-10-02T10:00:00Z" } },
    { google_review_id: "r3", reviewer_name: "Anon", star_rating: 4, comment: "", review_create_time: "2026-09-01T10:00:00Z" },
  ]

  it("shows status, rating and the right action per row", () => {
    render(<RvTable reviews={reviews} onReply={() => {}} title="All reviews · 3" note="Newest first" foot="Showing 1–3 of 3" />)
    const rows = screen.getAllByTestId("rv-row")
    expect(rows).toHaveLength(3)
    expect(rows[0].textContent).toContain("Needs reply")
    expect(rows[0].textContent).toContain("★★★★★")
    expect(rows[1].textContent).toContain("Replied")
    expect(rows[1].textContent).toContain("View reply")
    expect(rows[2].textContent).toContain("Rating only, no written review.")
    expect(screen.getByTestId("rv-foot").textContent).toBe("Showing 1–3 of 3")
  })

  it("opens the existing reply flow for an unanswered review", () => {
    const onReply = vi.fn()
    render(<RvTable reviews={reviews} onReply={onReply} title="t" />)
    fireEvent.click(screen.getByRole("button", { name: "Reply to Priya S." }))
    expect(onReply).toHaveBeenCalledWith(reviews[0])
  })

  it("expands a row to the full review and, when there is one, the reply", () => {
    render(<RvTable reviews={reviews} onReply={() => {}} title="t" />)
    const rows = screen.getAllByTestId("rv-row")
    expect(within(rows[1]).queryByTestId("rv-expanded")).toBeNull()
    fireEvent.click(within(rows[1]).getByRole("button", { name: /View reply to Ramesh K\./ }))
    const open = within(rows[1]).getByTestId("rv-expanded")
    expect(open.textContent).toContain("Full review")
    expect(open.textContent).toContain("Your reply")
    expect(open.textContent).toContain("Sorry about that.")
    fireEvent.click(within(rows[0]).getByText("Dr Kothari explained everything patiently."))
    expect(within(rows[0]).getByTestId("rv-expanded").textContent).not.toContain("Your reply")
  })
})

describe("ReviewsHeader and ViewTabs", () => {
  it("sends the title, breadcrumb and business to the shell header", () => {
    render(withPageHeader(<ReviewsHeader businessName="Krishna Eye Centre" syncedAt="2026-11-17T10:00:00Z" reviewLink="https://g.page/r/x/review" />))
    expect(screen.getByRole("heading", { name: "Reviews" })).toBeTruthy()
    expect(screen.getByTestId("page-header-breadcrumb").textContent).toContain("Dashboard / SEO / Google data")
    expect(screen.getByTestId("rv-meta").textContent).toContain("Krishna Eye Centre")
    expect(screen.getByTestId("rv-synced").textContent).toContain("Synced")
    expect(screen.getByTestId("rv-link").textContent).toContain("Get review link")
  })

  it("copies the review link, and offers no button when Google gave none", async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    const { unmount } = render(withPageHeader(<ReviewsHeader businessName="B" reviewLink="https://g.page/r/x/review" />))
    fireEvent.click(screen.getByTestId("rv-link"))
    expect(writeText).toHaveBeenCalledWith("https://g.page/r/x/review")
    expect(await screen.findByText("Link copied")).toBeTruthy()
    unmount()
    render(withPageHeader(<ReviewsHeader businessName="B" />))
    expect(screen.queryByTestId("rv-link")).toBeNull()
  })

  it("switches between List and Insights", () => {
    const onChange = vi.fn()
    render(<ViewTabs view="list" onChange={onChange} />)
    expect(screen.getByRole("button", { name: "List" }).getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(screen.getByRole("button", { name: "Insights" }))
    expect(onChange).toHaveBeenCalledWith("insights")
  })
})
