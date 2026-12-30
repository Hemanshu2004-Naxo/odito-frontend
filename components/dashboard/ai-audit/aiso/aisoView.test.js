import { describe, expect, test } from "vitest"
import { buildAisoSummary, buildBotRows, buildPillars, countAllowed } from "./aisoView"

describe("aisoView", () => {
  test("bot rows: pass = allowed, fail = blocked, missing = not checked (never assumed allowed)", () => {
    const rows = buildBotRows({ gptbot: "pass", claudebot: "fail", perplexitybot: "pass", google_extended: "pass" })
    expect(rows.map((r) => [r.bot, r.status])).toEqual([["GPTBot", "allowed"], ["ClaudeBot", "blocked"], ["PerplexityBot", "allowed"], ["Google-Extended", "allowed"], ["Bingbot", "unknown"]])
    expect(countAllowed(rows)).toEqual({ allowed: 3, total: 5 })
    expect(countAllowed(buildBotRows(null))).toBeNull()
  })

  test("pillars carry hero scores, check counts and their issues worst first; unknown cards go to 'other'", () => {
    const hub = { hero: { crawlability: 83, citability: 100, authority: 78, coverage: 40 }, cards: { crawlability: { total_passed: 8, total_failed: 2 } } }
    const issues = [
      { rule_id: "A", card: "crawlability", severity: "medium", pages_affected: 3 },
      { rule_id: "B", card: "crawlability", severity: "critical", pages_affected: null },
      { rule_id: "C", card: "mystery", severity: "low", pages_affected: 1 },
    ]
    const p = buildPillars(hub, issues)
    expect(p.map((x) => [x.key, x.score])).toEqual([["crawlability", 83], ["citability", 100], ["authority", 78], ["coverage", 40], ["other", null]])
    expect(p[0]).toMatchObject({ passed: 8, failed: 2 })
    expect(p[0].issues.map((i) => i.rule_id)).toEqual(["B", "A"])
    expect(p[4].issues.map((i) => i.rule_id)).toEqual(["C"])
    expect(buildPillars(hub, []).length).toBe(4)
  })

  test("summary: blocked bots, missing llms.txt and the weakest area, from stored figures only", () => {
    const botRows = buildBotRows({ gptbot: "fail", claudebot: "pass", perplexitybot: "pass", google_extended: "pass", bingbot: "pass" })
    const pillars = buildPillars({ hero: { crawlability: 60, citability: 90, authority: 45, coverage: 80 } }, [{ rule_id: "X", card: "authority", severity: "high" }])
    expect(buildAisoSummary({ score: 66, botRows, pillars, llms: "fail" })).toEqual({
      tone: "warn",
      text: "AI systems can read parts of your site: ChatGPT is blocked in your robots.txt, you have no llms.txt, your weakest area is authority (45 / 100). 1 issue to fix below.",
    })
    const allOk = buildBotRows({ gptbot: "pass", claudebot: "pass", perplexitybot: "pass", google_extended: "pass", bingbot: "pass" })
    expect(buildAisoSummary({ score: 89, botRows: allOk, pillars: buildPillars({ hero: { crawlability: 83, citability: 100, authority: 78, coverage: 90 } }, []), llms: "optimized" }).text)
      .toBe("AI systems can read and quote most of your site: all 5 major AI crawlers are allowed.")
    expect(buildAisoSummary({ score: null, botRows, pillars, llms: null })).toBeNull()
  })
})
