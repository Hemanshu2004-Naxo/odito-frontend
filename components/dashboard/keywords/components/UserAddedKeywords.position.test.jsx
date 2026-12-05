import { describe, it, expect, vi } from "vitest"
import { render, within, fireEvent } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import UserAddedKeywords, { getRankChange } from "./UserAddedKeywords"

// The expanded row fetches through apiService; nothing here may reach the network.
vi.mock("@/lib/apiService", () => ({ default: { getTrackedKeywordDetails: vi.fn(() => new Promise(() => {})) } }))
const withClient = (ui) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>

const wrap = (keywords) => ({
  domain: "example.com",
  location: "Jodhpur",
  keywords: keywords.map((k, i) => ({ _id: String(i), last_scan_status: "ok", ranking_urls: [], ...k })),
})

const positionCell = (kw) => {
  const { container } = render(<UserAddedKeywords data={wrap([kw])} />)
  return container.querySelector('[data-label="Position"]')
}

describe("getRankChange", () => {
  it("is positive for an improvement (lower number) and negative for a decline", () => {
    expect(getRankChange(8, 11)).toBe(3)
    expect(getRankChange(11, 7)).toBe(-4)
    expect(getRankChange(5, 5)).toBe(0)
  })
  it("is null whenever either side is unknown — never a fabricated change", () => {
    expect(getRankChange(null, 5)).toBeNull()
    expect(getRankChange(5, null)).toBeNull()
  })
})

describe("UserAddedKeywords — one Position column", () => {
  it("has ONE Position column and no Desktop / Mobile columns, even when old mobile data is stored", () => {
    const { container } = render(
      <UserAddedKeywords data={wrap([{ keyword: "k", current_rank: 8, mobile: { last_scan_status: "ok", current_rank: 12 } }])} />
    )
    const head = [...container.querySelectorAll(".kw-grid--head > div")].map((d) => d.textContent)
    expect(head).toContain("Position")
    expect(head).not.toContain("Desktop")
    expect(head).not.toContain("Mobile")
    expect(container.querySelector('[data-label="Mobile"]')).toBeNull()
    expect(container.querySelector('[data-label="Position"]').textContent).toContain("#8")
    expect(container.textContent).not.toContain("#12")
  })

  it("colours the badge by range: #1–3 green, #4–10 blue, #11–20 yellow, #21+ red", () => {
    const badge = (rank) => within(positionCell({ keyword: "k", current_rank: rank })).getByText(`#${rank}`)
    expect(badge(2).className).toContain("good")
    expect(badge(7).className).toContain("blue")
    expect(badge(15).className).toContain("fair")
    expect(badge(42).className).toContain("poor")
  })

  it("a successful check that did not find the site is a grey 'Not ranked' with how many results Google returned — not an error", () => {
    const cell = positionCell({ keyword: "k", current_rank: null, desktop_scan: { status: "not_found", returned_results: 86 } })
    const nr = within(cell).getByTestId("position-not-ranked")
    expect(nr.textContent).toBe("Not ranked")
    expect(nr.className).toContain("text-text-faint")
    expect(within(cell).getByTestId("desktop-not-ranked-note").textContent).toBe("Not in top 86 results")
    expect(cell.textContent).not.toMatch(/error|failed/i)
  })

  it("a failed check keeps the previous position as 'Last known #N · date' (grey) and the status says Scan Error with Retry", () => {
    const onRescan = vi.fn()
    const { container, getByTestId } = render(
      <UserAddedKeywords onRescan={onRescan} data={wrap([{ keyword: "k", current_rank: 4, last_scan_status: "error", last_scan_error: "Ranking check failed.",
        desktop_scan: { status: "scan_error", rank_stale: true, last_successful_scan_at: "2026-12-01T05:00:00Z" } }])} />
    )
    expect(getByTestId("desktop-stale-rank").textContent).toBe("Last known #4 · Dec 1")
    expect(container.querySelector('[data-label="Status"]').textContent).toContain("Scan Error")
    fireEvent.click(getByTestId("kw-retry"))
    expect(onRescan).toHaveBeenCalledWith("k")
  })

  it("Prev Week / Prev Month / Best / Benchmark / Status all read the single position", () => {
    const { container } = render(
      <UserAddedKeywords data={wrap([{ keyword: "k", current_rank: 6, prev_week_rank: 9, prev_month_rank: 14, best_rank: 3, benchmark_rank: 20, mobile: { last_scan_status: "ok", current_rank: 1, prev_week_rank: 1 } }])} />
    )
    const cell = (label) => container.querySelector(`[data-label="${label}"]`).textContent
    expect(cell("Prev Week")).toContain("#9")
    expect(cell("Prev Month")).toContain("#14")
    expect(cell("Best")).toBe("#3")
    expect(cell("Benchmark")).toBe("#20")
    expect(cell("Status")).toBe("Page 1")
  })

  it("Status is 'Page 3+' for a position beyond 20", () => {
    const { container } = render(<UserAddedKeywords data={wrap([{ keyword: "k", current_rank: 34 }])} />)
    expect(container.querySelector('[data-label="Status"]').textContent).toBe("Page 3+")
  })

  it("the trend is one line of the position (no dashed mobile line)", () => {
    const { getByTestId } = render(<UserAddedKeywords data={wrap([{ keyword: "k", current_rank: 6, prev_week_rank: 9, prev_month_rank: 14 }])} />)
    const spark = getByTestId("kw-spark")
    expect(spark.querySelectorAll("polyline")).toHaveLength(1)
    expect(spark.querySelector("[stroke-dasharray]")).toBeNull()
  })

  it("a pending (optimistic) keyword shows Scanning in the Position column", () => {
    expect(positionCell({ keyword: "k", current_rank: null, last_scan_status: "pending" }).textContent).toContain("Scanning")
  })

  it("opens the details region from the keyword toggle", () => {
    const { container, getByTestId } = render(withClient(
      <UserAddedKeywords projectId="p1" data={wrap([{ keyword: "k", current_rank: 4 }])} />
    ))
    expect(container.querySelector(".kw-expand")).toBeNull()
    fireEvent.click(getByTestId("kw-toggle"))
    expect(container.querySelector(".kw-expand [data-testid='kw-details']")).toBeTruthy()
  })
})
