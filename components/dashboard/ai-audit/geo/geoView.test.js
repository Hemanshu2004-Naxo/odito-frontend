import { describe, expect, test } from "vitest"
import { buildGeoSummary, buildSchemaRows, buildSignalRows, countPresent } from "./geoView"

const sig = (id, status, o = {}) => ({ id, label: id, status, description: `${id} ${status}`, passed_pages: 1, applicable_pages: 4, ...o })

describe("geoView", () => {
  test("signals are sorted missing → partly → present and pick up the matching issue's fix and pages", () => {
    const rows = buildSignalRows(
      [sig("nap", "pass"), sig("same_as", "warning"), sig("lb_schema", "fail"), sig("hours", "fail")],
      [{ rule_id: "GEO-059", recommendation: "Add LocalBusiness", affected_urls: ["https://a.com/"] }],
    )
    expect(rows.map((r) => [r.id, r.result])).toEqual([["lb_schema", "Missing"], ["hours", "Missing"], ["same_as", "Partly"], ["nap", "Present"]])
    expect(rows[0]).toMatchObject({ rule: "GEO-059", fix: "Add LocalBusiness", urls: ["https://a.com/"], passed: 1, applicable: 4 })
    expect(rows[1].fix).toBeNull()
  })

  test("an unknown signal id keeps the backend label and is never dropped", () => {
    const [r] = buildSignalRows([sig("new_thing", "pass", { label: "New thing" })], [])
    expect(r).toMatchObject({ name: "New thing", rule: null, why: null })
  })

  test("signals present counts only full passes; no signals is unknown", () => {
    expect(countPresent([sig("a", "pass"), sig("b", "warning"), sig("c", "pass")])).toEqual({ present: 2, total: 3 })
    expect(countPresent([])).toBeNull()
    expect(countPresent(undefined)).toBeNull()
  })

  test("a signal no audited page applies to is 'Not checked', sorts last and is not counted as present or missing", () => {
    const rows = buildSignalRows([sig("geocoords", "not_applicable", { applicable_pages: 0, passed_pages: 0 }), sig("nap", "pass"), sig("hours", "fail")], [])
    expect(rows.map((r) => [r.id, r.result])).toEqual([["hours", "Missing"], ["nap", "Present"], ["geocoords", "Not checked"]])
    expect(countPresent([sig("a", "pass"), sig("b", "not_applicable"), sig("c", "fail")])).toEqual({ present: 1, total: 2 })
    expect(countPresent([sig("a", "not_applicable")])).toBeNull()
    const none = buildSignalRows([sig("nap", "not_applicable"), sig("hours", "not_applicable")], [])
    expect(buildGeoSummary({ score: 0, rows: none }).tone).toBe("info")
    expect(buildGeoSummary({ score: 90, rows: buildSignalRows([sig("nap", "pass"), sig("hours", "not_applicable")], []) }).tone).toBe("good")
  })

  test("schema rows: worst coverage first, page types with no pages left out", () => {
    const rows = buildSchemaRows([
      { schema_type: "Article", applicable_pages: 10, pages_with_schema: 9, pages_missing_schema: 1, coverage_percent: 90 },
      { schema_type: "Product", applicable_pages: 0, pages_with_schema: 0, coverage_percent: 0 },
      { schema_type: "LocalBusiness", applicable_pages: 4, pages_with_schema: 2, pages_missing_schema: 2, coverage_percent: 50 },
      { schema_type: "Service", applicable_pages: 5, pages_with_schema: 0, pages_missing_schema: 5, coverage_percent: 0 },
    ])
    expect(rows.map((r) => [r.type, r.result])).toEqual([["Service", "Missing"], ["LocalBusiness", "Partly"], ["Article", "Present"]])
  })

  test("summary names the missing and partly signals and follows the score tone", () => {
    const rows = buildSignalRows([sig("lb_schema", "fail"), sig("same_as", "fail"), sig("hours", "warning"), sig("nap", "pass")], [])
    expect(buildGeoSummary({ score: 8, rows })).toEqual({
      tone: "bad",
      text: "AI tools can't fully confirm your business is real: 2 signals are missing (business schema, links to your profiles) and 1 is only partly in place (opening hours). These are what ChatGPT, Gemini and Google AI check before recommending a business.",
    })
    expect(buildGeoSummary({ score: 90, rows: buildSignalRows([sig("nap", "pass")], []) }).tone).toBe("good")
    expect(buildGeoSummary({ score: null, rows })).toBeNull()
  })
})
