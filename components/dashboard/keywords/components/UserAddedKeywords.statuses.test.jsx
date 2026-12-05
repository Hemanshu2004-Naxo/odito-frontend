import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import UserAddedKeywords, { notRankedNote, isLowConfidence, checkedTopNote } from "./UserAddedKeywords"

vi.mock("@/lib/apiService", () => ({ default: { getTrackedKeywordDetails: vi.fn(() => new Promise(() => {})) } }))
const withClient = (ui) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>
const row = (kw) => render(withClient(<UserAddedKeywords data={{ domain: "example.com", location: "Nashik", keywords: [{ _id: "1", last_scan_status: "ok", ranking_urls: [], ...kw }] }} />)).container

describe("notRankedNote: a check that ran but found no ranking, said as exactly what it is", () => {
  it("complete -> 'Not in top N'; partial -> '(partial)'; unreadable results -> '(X unreadable)'; N is what was returned", () => {
    expect(notRankedNote({ status: "not_found", returned_results: 48 }).text).toBe("Not in top 48")
    expect(notRankedNote({ status: "not_found_partial", returned_results: 9 }).text).toBe("Not in top 9 (partial)")
    expect(notRankedNote({ status: "not_found_uncertain", returned_results: 100, unresolved_candidates: 3 }).text).toBe("Not in top 100 (3 unreadable)")
    expect(notRankedNote({ status: "not_found" }, 100).text).toBe("Not in top 100")
    expect(notRankedNote(undefined).text).toBe("Not ranked")
  })

  it("a complete check where Google itself had fewer results than requested says so (real asgeyehospital.com: 65 of 100)", () => {
    const full = { result_completeness: "full", coverage_complete: true, requested_depth: 100, scan_params: { configured_depth: 100 } }
    const a = notRankedNote({ ...full, status: "not_found", returned_results: 65 })
    expect(a.text).toBe("Not in Google's 65 results")
    expect(a.title).toMatch(/Google showed only 65 results for this search \(top 100 requested\)/)
    expect(notRankedNote({ ...full, status: "not_found_uncertain", returned_results: 61, unresolved_candidates: 7 }).text).toBe("Not in Google's 61 results (7 unreadable)")
    // the full depth returned, or a partial answer: unchanged
    expect(notRankedNote({ ...full, status: "not_found", returned_results: 100 }).text).toBe("Not in top 100")
    expect(notRankedNote({ ...full, result_completeness: "partial", coverage_complete: false, status: "not_found_partial", returned_results: 19 }).text).toBe("Not in top 19 (partial)")
  })
  it("low confidence is only flagged for brand-name matches", () => {
    expect(isLowConfidence([{ rank: 4, url: "u", match_confidence: "low" }])).toBe(true)
    expect(isLowConfidence([{ rank: 4, url: "u" }])).toBe(false)
    expect(isLowConfidence(undefined)).toBe(false)
  })
})

describe("keyword table statuses", () => {
  it("desktop partial / uncertain / complete not-found show their own note and NEVER the Scan Error badge", () => {
    const partial = row({ current_rank: null, desktop_scan: { status: "not_found_partial", returned_results: 9 } })
    expect(partial.querySelector('[data-testid="desktop-not-ranked-note"]').textContent).toBe("Not in top 9 results (partial)")
    expect(partial.textContent).not.toMatch(/Scan Error/)
    expect(partial.querySelector('[data-testid="desktop-status-not-ranked"]').textContent).toBe("Not ranked (partial)")
    const uncertain = row({ current_rank: null, desktop_scan: { status: "not_found_uncertain", returned_results: 40, unresolved_candidates: 2 } })
    expect(uncertain.querySelector('[data-testid="desktop-not-ranked-note"]').textContent).toBe("Not in top 40 results (2 unreadable)")
    expect(uncertain.textContent).not.toMatch(/Scan Error/)
    const complete = row({ current_rank: null, desktop_scan: { status: "not_found", returned_results: 100 } })
    expect(complete.querySelector('[data-testid="desktop-not-ranked-note"]').textContent).toBe("Not in top 100 results")
  })

  it("desktop: a rank kept through a failed scan is 'Last known #N · <date>' in grey and the status is Scan Error, not Page 1", () => {
    const stale = row({ current_rank: 4, last_scan_status: "error", last_scan_error: "Ranking check temporarily unavailable.",
      desktop_scan: { status: "scan_error", rank_stale: true, current_rank: 4, last_successful_scan_at: "2026-11-29T10:00:00Z" } })
    expect(screen.getByTestId("desktop-stale-rank").textContent).toBe("Last known #4 · Nov 29")
    expect(stale.textContent).toMatch(/Scan Error/)
    expect(stale.textContent).not.toMatch(/Page 1/)
  })

  it("desktop: no 'checked top N' under a rank, even when the check fell short", () => {
    row({ current_rank: 1, desktop_scan: { status: "partial_success", depth_reached: 8, requested_depth: 100, result_completeness: "short", coverage_complete: false } })
    expect(screen.queryByTestId("desktop-checked-top")).toBeNull()
  })

  it("desktop: 'checked top N' under a not-found verdict from a short check; none when the check was complete", () => {
    const short = row({ current_rank: null, desktop_scan: { status: "not_found", returned_results: 9, depth_reached: 9, requested_depth: 100, result_completeness: "short", coverage_complete: false } })
    expect(within(short).getByTestId("desktop-checked-top").textContent).toBe("checked top 9")
    const full = row({ current_rank: null, desktop_scan: { status: "not_found", returned_results: 47, depth_reached: 47, requested_depth: 100, result_completeness: "full", coverage_complete: true } })
    expect(within(full).queryByTestId("desktop-checked-top")).toBeNull()
  })

  it("a real scan_error still shows Scan Error (and no not-ranked note); null is never shown as rank 0", () => {
    const failed = row({ current_rank: null, last_scan_status: "error", last_scan_error: "Ranking check timed out. Please try again." })
    expect(failed.textContent).toMatch(/Scan Error/)
    expect(failed.querySelector('[data-testid="desktop-not-ranked-note"]')).toBeNull()
    expect(failed.textContent).not.toMatch(/(^|\D)0(\D|$)/)
  })

  it("a low-confidence (brand-name) rank is shown with a ≈ and an explanation", () => {
    const c = row({ current_rank: 4, ranking_urls: [{ rank: 4, url: "https://google.com/goto?url=CAES", match_confidence: "low", match_basis: "brand_name", url_masked: true }] })
    const mark = c.querySelector('[data-testid="desktop-low-confidence"]')
    expect(mark.textContent).toBe("≈")
    expect(mark.getAttribute("title")).toMatch(/brand name/i)
    const verified = row({ current_rank: 4, ranking_urls: [{ rank: 4, url: "https://example.com/" }] })
    expect(verified.querySelector('[data-testid="desktop-low-confidence"]')).toBeNull()
  })

  it("stored mobile data is never shown (one position per keyword)", () => {
    const c = row({ current_rank: 3, mobile: { last_scan_status: "ok", current_rank: null, tracked_depth: 50, scan: { status: "not_found_uncertain", returned_results: 50, unresolved_candidates: 1 } } })
    expect(c.querySelector('[data-testid^="mobile-"]')).toBeNull()
    expect(c.querySelector('[data-label="Mobile"]')).toBeNull()
  })
})

describe("Retry on a failed check", () => {
  const rows = (kw, onRescan) => render(withClient(<UserAddedKeywords data={{ domain: "example.com", location: "Nashik", keywords: [{ _id: "1", keyword: "best eye center", last_scan_status: "ok", ranking_urls: [], ...kw }] }} onRescan={onRescan} />))

  it("a desktop scan error shows a visible Retry that rescans that keyword", () => {
    const onRescan = vi.fn()
    rows({ current_rank: null, last_scan_status: "error" }, onRescan)
    fireEvent.click(screen.getByTestId("kw-retry"))
    expect(onRescan).toHaveBeenCalledWith("best eye center")
  })

  it("healthy rows offer no Retry, even when old stored mobile data says its last check failed", () => {
    rows({ current_rank: 4, mobile: { last_scan_status: "error", current_rank: null } }, vi.fn())
    expect(screen.queryByTestId("kw-retry")).toBeNull()
  })
})

describe("checkedTopNote: \"checked top N\" only when the check fell short", () => {
  it("a complete check with fewer results than requested shows no label", () => {
    expect(checkedTopNote({ depth_reached: 47, requested_depth: 100, result_completeness: "full", coverage_complete: true })).toBe(null)
    expect(checkedTopNote({ depth_reached: 47, requested_depth: 100, result_completeness: "full" })).toBe(null)
  })
  it("a partial (40106) check still shows the label", () => {
    expect(checkedTopNote({ depth_reached: 8, requested_depth: 100, result_completeness: "partial", coverage_complete: false })?.text).toBe("checked top 8")
  })
  it("a short check still shows the label", () => {
    expect(checkedTopNote({ depth_reached: 60, requested_depth: 100, result_completeness: "short", coverage_complete: false })?.text).toBe("checked top 60")
  })
  it("an old record without coverage fields keeps the depth comparison", () => {
    expect(checkedTopNote({ depth_reached: 47, requested_depth: 100 })?.text).toBe("checked top 47")
  })
  it("ranked #1 with 8 of 100 (short) -> no note: a found rank never gets one", () => {
    expect(checkedTopNote({ depth_reached: 8, requested_depth: 100, result_completeness: "short", coverage_complete: false }, 1)).toBe(null)
  })
  it("not found with 9 of 100 (short) -> 'checked top 9'", () => {
    expect(checkedTopNote({ depth_reached: 9, requested_depth: 100, result_completeness: "short", coverage_complete: false }, null)?.text).toBe("checked top 9")
  })
  it("not found with a full answer -> no note", () => {
    expect(checkedTopNote({ depth_reached: 47, requested_depth: 100, result_completeness: "full", coverage_complete: true }, null)).toBe(null)
  })
})
