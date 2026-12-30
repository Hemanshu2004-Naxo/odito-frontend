import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, within, fireEvent, cleanup } from "@testing-library/react"
import { PsKpis, PsStatusPills, PsTable } from "./PostsList"
import PostsHeader from "./PostsHeader"
import { withPageHeader } from "@/test-utils/pageHeader"
import { daysSince, detailLine, postBoxes, postRow, stateOf, topicOf } from "./postsView"

afterEach(cleanup)

const NOW = new Date("2026-11-20T12:00:00Z").getTime()

describe("postsView helpers", () => {
  it("counts whole days since a date and ignores a bad or future one", () => {
    expect(daysSince("2026-11-08T12:00:00Z", NOW)).toBe(12)
    expect(daysSince("2026-11-20T11:00:00Z", NOW)).toBe(0)
    expect(daysSince("2026-12-01T00:00:00Z", NOW)).toBeNull()
    expect(daysSince("nope", NOW)).toBeNull()
    expect(daysSince(undefined, NOW)).toBeNull()
  })

  it("works the boxes out and shows dashes until a post is measured", () => {
    expect(postBoxes({ totalPosts: 6, livePosts: 2, totalViews: 340, totalActions: 18, postsWithMetrics: 4 }, "2026-11-08T12:00:00Z", NOW))
      .toMatchObject({ total: 6, live: 2, views: 340, clicks: 18, measured: true, lastDays: 12 })
    const none = postBoxes({ totalPosts: 3, livePosts: 1, totalViews: 0, totalActions: 0, postsWithMetrics: 0 }, null, NOW)
    expect(none).toMatchObject({ views: null, clicks: null, measured: false, lastDays: null })
    expect(postBoxes({ totalPosts: 0, livePosts: 0, totalViews: 0, totalActions: 0, postsWithMetrics: 0 }, null, NOW).views).toBe(0)
    expect(postBoxes(undefined, null, NOW)).toMatchObject({ total: null, live: null, views: null })
  })

  it("names topic types and states in the reference's words", () => {
    expect(topicOf("STANDARD").label).toBe("Update")
    expect(topicOf("OFFER")).toEqual({ label: "Offer", tone: "good" })
    expect(topicOf("WHATEVER").label).toBe("Update")
    expect(stateOf("PROCESSING").label).toBe("Processing")
    expect(stateOf("LOCAL_POST_STATE_UNSPECIFIED").label).toBe("Published")
  })

  it("only reports views and clicks Google has measured for that post", () => {
    expect(postRow({ views_search: 5, actions_call_to_action: 2 })).toMatchObject({ measured: false, views: null, clicks: null })
    expect(postRow({ metrics_last_synced_at: "2026-11-01", views_search: 5, actions_call_to_action: 2 })).toMatchObject({ measured: true, views: 5, clicks: 2 })
    expect(postRow({ metrics_last_synced_at: "2026-11-01" })).toMatchObject({ views: 0, clicks: 0 })
    expect(postRow({ call_to_action: { action_type: "BOOK", url: "https://x.com" } }).cta.url).toBe("https://x.com")
    expect(postRow({ call_to_action: { action_type: "ACTION_TYPE_UNSPECIFIED", url: "https://x.com" } }).cta).toBeNull()
  })

  it("adds one detail line for an event or an offer", () => {
    expect(detailLine({ event: { title: "Eye camp", schedule: { start_date: { year: 2026, month: 11, day: 24 } } } })).toBe("Eye camp · 2026-11-24")
    expect(detailLine({ offer: { coupon_code: "SAVE10" } })).toBe("Coupon SAVE10")
    expect(detailLine({})).toBe("")
  })
})

describe("PsKpis", () => {
  const boxes = postBoxes({ totalPosts: 6, livePosts: 2, totalViews: 340, totalActions: 18, postsWithMetrics: 4 }, "2026-11-08T12:00:00Z", NOW)

  it("shows the five boxes, with Live as a filter and a nudge when the last post is old", () => {
    const onToggleLive = vi.fn()
    render(<PsKpis boxes={boxes} loading={false} liveActive={false} onToggleLive={onToggleLive} />)
    expect(screen.getByTestId("ps-kpi-total").textContent).toContain("6")
    expect(screen.getByTestId("ps-kpi-live").textContent).toContain("2")
    expect(screen.getByTestId("ps-kpi-views").textContent).toContain("340")
    expect(screen.getByTestId("ps-kpi-clicks").textContent).toContain("18")
    expect(screen.getByTestId("ps-kpi-last").textContent).toContain("12")
    expect(screen.getByTestId("ps-kpi-last").textContent).toContain("days ago")
    expect(screen.getByTestId("ps-kpi-last").textContent).toContain("Aim for one a week")
    fireEvent.click(screen.getByTestId("ps-kpi-live"))
    expect(onToggleLive).toHaveBeenCalled()
    expect(screen.getByTestId("ps-kpi-total").getAttribute("aria-pressed")).toBeNull()
  })

  it("shows dashes and says why when nothing has been measured or posted", () => {
    const empty = postBoxes({ totalPosts: 3, livePosts: 1, totalViews: 0, totalActions: 0, postsWithMetrics: 0 }, null, NOW)
    render(<PsKpis boxes={empty} loading={false} liveActive onToggleLive={() => {}} />)
    expect(screen.getByTestId("ps-kpi-views").textContent).toContain("—")
    expect(screen.getByTestId("ps-kpi-views").textContent).toContain("Not measured yet")
    expect(screen.getByTestId("ps-kpi-last").textContent).toContain("—")
    expect(screen.getByTestId("ps-kpi-last").textContent).toContain("No posts yet")
    expect(screen.getByTestId("ps-kpi-live").textContent).toContain("Showing")
  })
})

describe("PsStatusPills", () => {
  it("presses the active status and reports a change", () => {
    const onChange = vi.fn()
    render(<PsStatusPills value="LIVE" onChange={onChange} counts={{ ALL: 6, LIVE: 2 }} />)
    expect(screen.getByTestId("ps-pill-LIVE").getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByTestId("ps-pill-ALL").textContent).toBe("All 6")
    expect(screen.getByTestId("ps-pill-REJECTED").textContent).toBe("Rejected")
    fireEvent.click(screen.getByTestId("ps-pill-REJECTED"))
    expect(onChange).toHaveBeenCalledWith("REJECTED")
  })
})

describe("PsTable", () => {
  const posts = [
    { google_post_id: "p1", topic_type: "OFFER", state: "LIVE", summary: "Cashless LASIK consultations", create_time: "2026-11-05T10:00:00Z", metrics_last_synced_at: "2026-11-06", views_search: 198, actions_call_to_action: 11, call_to_action: { action_type: "BOOK", url: "https://x.com/book" }, search_url: "https://g.co/p1" },
    { google_post_id: "p2", topic_type: "EVENT", state: "PROCESSING", summary: "Kids' eye check week", create_time: "2026-11-24T10:00:00Z", event: { title: "Check week", schedule: { start_date: { year: 2026, month: 11, day: 24 } } } },
    { google_post_id: "p3", topic_type: "STANDARD", state: "REJECTED", summary: "Spam-looking text", create_time: "2026-10-01T10:00:00Z", rejection_reason: "Contains a phone number in the text." },
  ]

  it("shows type, status, views and clicks per post, with a dash when not measured", () => {
    render(<PsTable posts={posts} onEdit={() => {}} onDelete={() => {}} title="All posts · 3" foot="Newest first" />)
    const rows = screen.getAllByTestId("ps-row")
    expect(rows).toHaveLength(3)
    expect(rows[0].textContent).toContain("Offer")
    expect(rows[0].textContent).toContain("Live")
    expect(rows[0].textContent).toContain("198")
    expect(rows[0].textContent).toContain("Book →")
    expect(rows[1].textContent).toContain("Processing")
    expect(rows[1].textContent).toContain("Check week · 2026-11-24")
    expect(rows[1].textContent).toContain("——")
    expect(within(rows[2]).getByTestId("ps-rejected").textContent).toBe("Contains a phone number in the text.")
    expect(screen.getByTestId("ps-foot").textContent).toBe("Newest first")
  })

  it("keeps edit and delete for each post and a link to Google Search when there is one", () => {
    const onEdit = vi.fn(), onDelete = vi.fn()
    render(<PsTable posts={posts} onEdit={onEdit} onDelete={onDelete} title="t" />)
    const rows = screen.getAllByTestId("ps-row")
    fireEvent.click(within(rows[0]).getByRole("button", { name: "Edit post" }))
    fireEvent.click(within(rows[2]).getByRole("button", { name: "Delete post" }))
    expect(onEdit).toHaveBeenCalledWith(posts[0])
    expect(onDelete).toHaveBeenCalledWith(posts[2])
    expect(within(rows[0]).getByRole("link", { name: "View on Google Search" }).getAttribute("href")).toBe("https://g.co/p1")
    expect(within(rows[1]).queryByRole("link", { name: "View on Google Search" })).toBeNull()
  })
})

describe("PostsHeader", () => {
  it("sends the title, breadcrumb and both actions to the shell header", () => {
    const onCreatePost = vi.fn(), onSync = vi.fn()
    render(withPageHeader(<PostsHeader businessName="Krishna Eye Centre" lastSyncedAt={new Date().toISOString()} syncing={false} onSync={onSync} onCreatePost={onCreatePost} />))
    expect(screen.getByRole("heading", { name: "Posts" })).toBeTruthy()
    expect(screen.getByTestId("page-header-breadcrumb").textContent).toContain("Dashboard / SEO / Google data")
    expect(screen.getByTestId("ps-meta").textContent).toContain("Krishna Eye Centre")
    fireEvent.click(screen.getByTestId("ps-new"))
    fireEvent.click(screen.getByTestId("ps-sync"))
    expect(onCreatePost).toHaveBeenCalled()
    expect(onSync).toHaveBeenCalled()
  })

  it("has no actions before a location is set up", () => {
    render(withPageHeader(<PostsHeader />))
    expect(screen.queryByTestId("ps-new")).toBeNull()
    expect(screen.queryByTestId("ps-sync")).toBeNull()
  })

  it("disables Sync while syncing", () => {
    render(withPageHeader(<PostsHeader syncing onSync={() => {}} onCreatePost={() => {}} />))
    expect(screen.getByTestId("ps-sync").disabled).toBe(true)
  })
})
