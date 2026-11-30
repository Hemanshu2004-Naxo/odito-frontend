/**
 * A stand-in for services/seoScanService in page tests: the saved-comparison read answers "nothing saved" unless a test sets `parts`.
 * Use with vi.hoisted + vi.mock("@/services/seoScanService", ...).
 */
export const emptyPart = () => ({ latest: null, comparisonDate: null, baseline: null, series: [], history: 0 })

export function comparisonAnswer({ parts, range }, saved = {}) {
  return { success: true, data: { range, parts: Object.fromEntries(parts.map((p) => [p, saved[p] ?? emptyPart()])) } }
}
