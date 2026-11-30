import { describe, expect, test } from "vitest"
import { buildAeoSummary, countReadiness, markupScore, pageReadiness, rankPages, scoreWord, sortIssues } from "./aeoView"

const row = (o) => ({ url: "https://a.com/x", answer_first: "no", faq_section: "no", faq_schema: "no", voice: "no", ...o })

describe("aeoView", () => {
  test("readiness: yes = 1, partly = ½, out of the four checks", () => {
    expect(pageReadiness(row({ answer_first: "yes", faq_section: "yes", faq_schema: "partly" }))).toBe(63)
    expect(pageReadiness(row({}))).toBe(0)
    expect(pageReadiness(row({ answer_first: "yes", faq_section: "yes", faq_schema: "yes", voice: "yes" }))).toBe(100)
  })

  test("pages are ranked most ready first and counted ready / partly / not", () => {
    const rows = [row({ url: "a" }), row({ url: "b", answer_first: "yes", faq_section: "yes", faq_schema: "yes" }), row({ url: "c", answer_first: "yes" })]
    expect(rankPages(rows).map((r) => [r.url, r.readiness])).toEqual([["b", 75], ["c", 25], ["a", 0]])
    expect(countReadiness(rows)).toEqual({ ready: 1, partly: 1, not: 1 })
  })

  test("markup score is the mean of FAQ and voice; unknown stays unknown", () => {
    expect(markupScore({ faq_coverage: { score: 0 }, voice_search: { score: 40 } })).toBe(20)
    expect(markupScore({})).toBeNull()
    expect(scoreWord(0, { zero: "Missing" })).toBe("Missing")
    expect(scoreWord(54)).toBe("Needs work")
    expect(scoreWord(null)).toBeNull()
  })

  test("issues worst first: severity, then pages affected", () => {
    const out = sortIssues([{ rule_id: "a", severity: "low", pages_affected: 99 }, { rule_id: "b", severity: "high", pages_affected: 2 }, { rule_id: "c", severity: "high", pages_affected: 9 }, { rule_id: "d", severity: "critical", pages_affected: 1 }])
    expect(out.map((i) => i.rule_id)).toEqual(["d", "c", "b", "a"])
  })

  test("the summary is built from the stored figures only, and says nothing without pages", () => {
    const rows = [row({ answer_first: "yes" }), row({}), row({ faq_schema: "partly" })]
    expect(buildAeoSummary({ pagesTotal: 3, counts: countReadiness(rows), rows })).toBe("Answer engines (Google AI, voice assistants, ChatGPT) pick pages that answer the question in the first lines. 1 of your 3 pages does that, 1 has FAQ markup and 0 voice markup. No page is fully answer-ready yet.")
    expect(buildAeoSummary({ pagesTotal: 0, counts: { ready: 0 }, rows: [] })).toBeNull()
  })
})
