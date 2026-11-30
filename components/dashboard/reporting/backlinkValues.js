/** Figures derived from a saved backlink summary, the same way the cards derive them from the current one (mapBacklinkSummary). Null when unknown. */

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null)

/** Backlinks that are not broken. */
export function workingOf(values) {
  const all = num(values?.backlinks)
  const broken = num(values?.broken_backlinks)
  return all === null || broken === null ? null : Math.max(0, all - broken)
}

/** Share of the linking sites with at least one followed link, in percent. */
export function dofollowPercentOf(values) {
  const all = num(values?.referring_domains)
  const nofollow = num(values?.referring_domains_nofollow)
  return all === null || nofollow === null || all === 0 ? null : ((all - nofollow) / all) * 100
}
