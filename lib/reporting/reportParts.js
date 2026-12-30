/**
 * Which saved datasets each report's cards are compared on (the `parts` of GET /seo-data/comparison). The report bar and the report ask with the
 * same list, so they share one request. A report that is not here has no saved history its cards could be compared with.
 * `monthly`: it also has the provider's monthly history, so it has a range even before Odito has saved two snapshots.
 */
export const REPORT_PARTS = Object.freeze({
  "domain-overview": Object.freeze({ parts: Object.freeze(["rank-overview", "backlinks"]), monthly: true }),
  traffic: Object.freeze({ parts: Object.freeze(["rank-overview"]), monthly: true }),
  "organic-keywords": Object.freeze({ parts: Object.freeze(["rank-overview"]) }),
  "offpage-overview": Object.freeze({ parts: Object.freeze(["backlinks"]) }),
  backlinks: Object.freeze({ parts: Object.freeze(["backlinks"]) }),
  "referring-domains": Object.freeze({ parts: Object.freeze(["backlinks"]) }),
  "top-pages": Object.freeze({ parts: Object.freeze(["backlinks", "tp-counts"]) }),
})

const NONE = Object.freeze([])
export const partsOf = (page) => REPORT_PARTS[page]?.parts ?? NONE
export const hasMonthlyHistory = (page) => Boolean(REPORT_PARTS[page]?.monthly)
