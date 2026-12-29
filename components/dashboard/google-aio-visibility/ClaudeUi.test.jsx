import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, within, cleanup, fireEvent } from "@testing-library/react"

const h = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock("@/lib/apiService", () => ({ default: { post: (...a) => h.post(...a), get: vi.fn() } }))

import ClaudeEvidence from "./ClaudeEvidence"
import ClaudeMetricBoxes from "./ClaudeMetricBoxes"
import LiveRunProgress from "./LiveRunProgress"
import googleAioVisibilityService from "@/services/googleAioVisibilityService"
import { errorText } from "./format"

afterEach(() => { cleanup(); h.post.mockReset() })

const ANSWERED = {
  status: "succeeded", model: "claude-sonnet-4-5", brandMentioned: true, mentionStatus: "mentioned", mentionExcerpt: "ASG Eye Hospital is a good option", websiteCited: true,
  referencesStatus: "available", referenceCount: 2, retrievedAt: "2026-11-21T06:30:00Z", cost: 0.0124, costUnit: "USD",
  competitors: [{ name: "Sankara Eye Care", mentioned: true, cited: false }],
  text: "ASG Eye Hospital is a good option in Nashik.\n<script>alert(1)</script>", fanOutQueries: ["best eye hospital nashik"], usage: { webSearchCalls: 2 },
  references: [
    { url: "https://asgeye.example/nashik", host: "asgeye.example", title: "ASG Nashik", isOwned: true },
    { url: "javascript:alert(1)", host: null, title: "bad link", isOwned: false },
  ],
  rejectedReferences: 1,
}

describe("ClaudeEvidence", () => {
  it("shows Claude's answer, mention, citation, sources, searches and cost; the answer is rendered as text", () => {
    const { container } = render(<ClaudeEvidence c={ANSWERED} />)
    const root = screen.getByTestId("claude-evidence")
    expect(root.textContent).toContain("Claude's answer")
    expect(root.textContent).toContain("claude-sonnet-4-5")
    expect(root.textContent).toContain("Business mentioned")
    expect(root.textContent).toContain("0.0124 USD")
    expect(screen.getByTestId("claude-answer").textContent).toContain("<script>alert(1)</script>")
    expect(container.querySelector("script")).toBeNull()
    expect(within(screen.getByTestId("claude-queries")).getByText("best eye hospital nashik")).toBeTruthy()
    expect(root.textContent).toContain("Your site")
    expect(root.textContent).toContain("1 link points to your website.")
    expect(root.textContent).toContain("Mention: “ASG Eye Hospital is a good option”")
  })

  it("only makes links for http(s) addresses", () => {
    render(<ClaudeEvidence c={ANSWERED} />)
    const links = within(screen.getByTestId("claude-sources")).getAllByRole("link")
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute("href")).toBe("https://asgeye.example/nashik")
    expect(links[0].getAttribute("rel")).toContain("nofollow")
    expect(screen.getByText("bad link")).toBeTruthy()
  })

  it("says an answer without source links cannot be checked for citations", () => {
    render(<ClaudeEvidence c={{ ...ANSWERED, references: [], referenceCount: 0, referencesStatus: "unavailable", websiteCited: null, rejectedReferences: 0 }} />)
    expect(screen.getByText("No source links returned")).toBeTruthy()
    expect(screen.getByText(/came back without source links/)).toBeTruthy()
  })

  it("explains a failed question with its reason and diagnostics, and a skipped one with why it was not sent", () => {
    const { unmount } = render(<ClaudeEvidence c={{ status: "failed", errorCode: "CLAUDE_SEARCH_ENGINE_ERROR", retryable: true, attempts: 2, durationMs: 33000, diagnostics: { httpStatus: null, providerCode: 40101, providerMessage: "Internal SE server error.", attempts: [{ durationMs: 15000 }, { durationMs: 18000 }] } }} />)
    expect(screen.getByText("The Claude request failed.")).toBeTruthy()
    expect(screen.getByTestId("claude-error").textContent).toContain("40101")
    expect(screen.getByText(/left out of Claude's counts/).textContent).toContain("Retry failed")
    expect(screen.getByText("Provider diagnostics")).toBeTruthy()
    unmount()
    render(<ClaudeEvidence c={{ status: "skipped", errorCode: "NOT_SENT_PROVIDER_ACCOUNT_ERROR", skipCause: "CLAUDE_INSUFFICIENT_CREDITS" }} />)
    expect(screen.getByText("This question was not sent to Claude.")).toBeTruthy()
    expect(screen.getByTestId("claude-error").textContent).toContain("out of credit")
  })

  it("labels an answer asked without a location, shows the place when one was sent, and claims nothing for an old answer", () => {
    const { rerender } = render(<ClaudeEvidence c={{ ...ANSWERED, searchLocation: { set: false, country: null, city: null } }} />)
    expect(screen.getByText("Claude location not set")).toBeTruthy()
    rerender(<ClaudeEvidence c={{ ...ANSWERED, searchLocation: { set: true, country: "US", city: "Houston" } }} />)
    expect(screen.queryByText("Claude location not set")).toBeNull()
    expect(screen.getByText("Houston, US")).toBeTruthy()
    rerender(<ClaudeEvidence c={ANSWERED} />)
    expect(screen.queryByText("Claude location not set")).toBeNull()
    expect(screen.queryByText("Claude searched from")).toBeNull()
  })

  it("explains an incomplete Google result as unknown, not as no overview", () => {
    expect(errorText("GOOGLE_AIO_PARTIAL_RESULTS")).toContain("unknown whether Google showed one")
  })

  it("renders nothing for a run that did not ask Claude", () => {
    const { container } = render(<ClaudeEvidence c={null} />)
    expect(container.innerHTML).toBe("")
  })

  it("has plain-language text for every Claude error code the server can store", () => {
    for (const code of ["CLAUDE_AUTH_FAILED", "CLAUDE_INSUFFICIENT_CREDITS", "CLAUDE_TIMEOUT", "CLAUDE_SEARCH_ENGINE_ERROR", "CLAUDE_MALFORMED_RESPONSE", "CLAUDE_DISABLED", "CLAUDE_UNEXPECTED_ERROR"]) {
      expect(errorText(code)).not.toBe(code)
    }
  })
})

describe("ClaudeMetricBoxes", () => {
  const claude = {
    model: "claude-sonnet-4-5", questions: { planned: 5, answered: 4, failed: 1, skipped: 0, pending: 0 },
    brandMention: { count: 3, denominator: 4, rate: 0.75 }, websiteCitation: { count: 1, denominator: 2, rate: 0.5 },
    uniqueCitedPages: { count: 1, citationOccurrences: 2 },
  }
  it("shows Claude's four numbers with their own bases", () => {
    render(<ClaudeMetricBoxes claude={claude} />)
    const root = screen.getByTestId("claude-kpis")
    expect(root.textContent).toContain("claude-sonnet-4-5")
    expect(screen.getByTestId("claude-kpis-mention").textContent).toContain("3 of 4")
    expect(root.textContent).not.toMatch(/\d%/)
    expect(screen.getByTestId("claude-kpis-citation").textContent).toMatch(/\d of \d/)
    expect(screen.getByTestId("claude-kpis-pages").textContent).toContain("2 citations in total")
    expect(screen.getByTestId("claude-kpis-answers").textContent).toContain("4/5")
    expect(screen.getByTestId("claude-kpis-answers").textContent).toContain("1 failed")
  })
  it("shows dashes, not zeros, when a rate cannot be worked out", () => {
    render(<ClaudeMetricBoxes claude={{ questions: { planned: 5, answered: 0, failed: 5 }, brandMention: { count: 0, denominator: 0, rate: null }, websiteCitation: { count: 0, denominator: 0, rate: null }, uniqueCitedPages: {} }} />)
    expect(screen.getByTestId("claude-kpis-mention").textContent).toContain("—")
    expect(screen.getByTestId("claude-kpis-citation").textContent).toContain("—")
  })
  it("renders nothing when the run did not ask Claude", () => {
    const { container } = render(<ClaudeMetricBoxes claude={null} />)
    expect(container.innerHTML).toBe("")
  })
})

describe("LiveRunProgress", () => {
  it("says Claude is being asked once the Google searches have settled", () => {
    render(<LiveRunProgress active={{ id: "r1", status: "running", progress: { completed: 5, total: 5, stage: "claude" }, questionStats: { succeeded: 4, failed: 1, skipped: 0 } }} live={null} onCancel={() => {}} cancelling={false} />)
    expect(screen.getByRole("status").textContent).toContain("Google searches finished (4 searched · 1 failed)")
    expect(screen.getByRole("status").textContent).toContain("now asking Claude")
  })
  it("keeps the normal wording during the Google stage", () => {
    render(<LiveRunProgress active={{ id: "r1", status: "running", progress: { completed: 2, total: 5, stage: "running" }, questionStats: { succeeded: 2, failed: 0, skipped: 0 } }} live={null} onCancel={() => {}} cancelling={false} />)
    expect(screen.getByRole("status").textContent).not.toContain("Claude")
  })
})

describe("startRun service", () => {
  it("sends includeClaude only when it was given, as a boolean", async () => {
    h.post.mockResolvedValue({})
    await googleAioVisibilityService.startRun("p1", { device: "desktop", includeClaude: true })
    expect(h.post).toHaveBeenLastCalledWith("/ai-visibility/google-aio/projects/p1/runs", { device: "desktop", includeClaude: true })
    await googleAioVisibilityService.startRun("p1", { device: "mobile", includeClaude: false })
    expect(h.post).toHaveBeenLastCalledWith("/ai-visibility/google-aio/projects/p1/runs", { device: "mobile", includeClaude: false })
    await googleAioVisibilityService.startRun("p1", { device: "desktop" })
    expect(h.post).toHaveBeenLastCalledWith("/ai-visibility/google-aio/projects/p1/runs", { device: "desktop" })
    await googleAioVisibilityService.startRun("p1", { device: "desktop", questionIds: ["a"], includeClaude: true })
    expect(h.post).toHaveBeenLastCalledWith("/ai-visibility/google-aio/projects/p1/runs", { device: "desktop", questionIds: ["a"], includeClaude: true })
  })
})

describe("Pages Claude Found (Not Cited)", () => {
  const found = {
    total: 3, alsoCited: 1,
    items: [
      { url: "https://www.lybrate.com/mumbai/clinic/krishna-eye-centre-parel-parel", host: "lybrate.com", domain: "lybrate.com", title: "Krishna Eye Centre - Parel", snippet: "A clinic in Parel", publishedAt: "2019-11-22T07:30:23Z" },
      { url: "https://other.example/x", host: "other.example", domain: "other.example", title: null, snippet: null, publishedAt: null },
    ],
  }

  it("is a collapsed, separate section with each page's title, domain, snippet and a link", () => {
    render(<ClaudeEvidence c={{ ...ANSWERED, pagesFound: found }} />)
    const section = screen.getByTestId("claude-found")
    expect(section.tagName).toBe("DETAILS")
    expect(section.hasAttribute("open")).toBe(false)
    expect(section.textContent).toContain("Pages Claude Found (Not Cited)")
    expect(section.textContent).toContain("· 2")
    const items = screen.getAllByTestId("claude-found-item")
    expect(items).toHaveLength(2)
    expect(items[0].textContent).toContain("Krishna Eye Centre - Parel")
    expect(items[0].textContent).toContain("A clinic in Parel")
    expect(within(items[0]).getByTestId("claude-found-domain").textContent).toBe("lybrate.com")
    expect(within(items[0]).getByRole("link").getAttribute("href")).toBe("https://www.lybrate.com/mumbai/clinic/krishna-eye-centre-parel-parel")
    expect(items[1].textContent).toContain("other.example")
    fireEvent.click(section.querySelector("summary"))
  })

  it("says plainly that they are not citations or mentions, and how many were already cited", () => {
    render(<ClaudeEvidence c={{ ...ANSWERED, pagesFound: found }} />)
    const section = screen.getByTestId("claude-found")
    expect(section.textContent).toContain("They are not counted as citations or mentions.")
    expect(section.textContent).toContain("1 other found page is already listed under “Sources Claude cited”.")
  })

  it("is separate from the cited sources: found pages never appear in that list", () => {
    render(<ClaudeEvidence c={{ ...ANSWERED, pagesFound: found }} />)
    const cited = within(screen.getByTestId("claude-sources")).getAllByRole("link").map((a) => a.getAttribute("href"))
    expect(cited).toEqual(["https://asgeye.example/nashik"])
    expect(screen.getByTestId("claude-found-list").textContent).not.toContain("asgeye.example")
  })

  it("only links http(s) addresses", () => {
    render(<ClaudeEvidence c={{ ...ANSWERED, pagesFound: { total: 1, alsoCited: 0, items: [{ url: "javascript:alert(1)", domain: "x", title: "bad", snippet: null }] } }} />)
    expect(within(screen.getByTestId("claude-found-list")).queryByRole("link")).toBeNull()
    expect(screen.getByText("bad")).toBeTruthy()
  })

  it("says none were found when the answer was recorded with an empty list", () => {
    render(<ClaudeEvidence c={{ ...ANSWERED, pagesFound: { total: 0, alsoCited: 0, items: [] } }} />)
    expect(screen.getByTestId("claude-found").textContent).toContain("Claude found no pages beyond the ones it cited.")
    expect(screen.getByTestId("claude-found").textContent).toContain("· 0")
  })

  it("shows nothing for an answer captured before found pages were recorded, and for a failed answer", () => {
    const { unmount } = render(<ClaudeEvidence c={{ ...ANSWERED, pagesFound: null }} />)
    expect(screen.queryByTestId("claude-found")).toBeNull()
    unmount()
    render(<ClaudeEvidence c={{ status: "failed", errorCode: "CLAUDE_TIMEOUT", pagesFound: null }} />)
    expect(screen.queryByTestId("claude-found")).toBeNull()
  })

  it("renders snippets and titles as text", () => {
    const { container } = render(<ClaudeEvidence c={{ ...ANSWERED, pagesFound: { total: 1, alsoCited: 0, items: [{ url: "https://a.example/x", domain: "a.example", title: "<img src=x onerror=alert(1)>", snippet: "<script>alert(2)</script>" }] } }} />)
    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector("script")).toBeNull()
    expect(screen.getByTestId("claude-found").textContent).toContain("<script>alert(2)</script>")
  })
})
