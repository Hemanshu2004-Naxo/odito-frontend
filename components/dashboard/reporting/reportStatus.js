/** What the report bar says about the page's saved data. Pure. */

/** "just now", "4 minutes ago", "3 hours ago", "2 days ago". */
export function ago(date, now = Date.now()) {
  const mins = Math.max(0, Math.round((now - new Date(date).getTime()) / 60_000))
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`
  const hours = Math.round(mins / 60)
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`
  const days = Math.round(hours / 24)
  return `${days} day${days === 1 ? "" : "s"} ago`
}

export const ERROR_TEXT = Object.freeze({
  PROVIDER_NETWORK_ERROR: "the data service could not be reached", PROVIDER_TIMEOUT: "the data service took too long", PROVIDER_UNAVAILABLE: "the data service was unavailable",
  PROVIDER_RATE_LIMITED: "the data service was busy", PROVIDER_AUTH_FAILED: "the data service refused the request", PROVIDER_INSUFFICIENT_CREDITS: "the data service is unavailable",
  PROVIDER_REQUEST_REJECTED: "the data service could not process this domain", RATE_LIMITED: "too many requests were made",
})

/** The status text next to the refresh action. */
export function describeStatus({ status, data, scan, now = Date.now() }) {
  if (status === "loading") return { kind: "loading", text: null }
  if (status === "error") return { kind: "error", text: "Couldn't read when this data was last updated." }
  if (scan) {
    const total = scan.totalDatasets ?? 0
    const done = (scan.datasetsCompleted ?? 0) + (scan.datasetsFailed ?? 0)
    const progress = total ? ` (${done} of ${total})` : ""
    return { kind: "collecting", text: data?.hasData ? `Updating${progress}. Showing saved data.` : `Collecting data${progress}…` }
  }
  if (!data?.hasData) return { kind: "empty", text: "No saved data yet" }
  return { kind: "saved", text: `Last updated ${ago(data.lastUpdatedAt, now)}` }
}

/** The line next to the refresh action: why the last collection failed, or what the click did. Null = nothing to say. */
export function describeRefresh({ data, result, collecting = false }) {
  if (result && !result.accepted) {
    if (result.reason === "COOLDOWN") {
      const at = result.retryAt ? new Date(result.retryAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null
      return { tone: "muted", text: `This data is up to date and was refreshed recently. ${at ? `You can refresh it again after ${at}.` : "Try again later."}` }
    }
    if (result.reason === "SCAN_IN_PROGRESS") return { tone: "muted", text: "Another report's data is being collected. Try again when it finishes." }
    if (result.reason === "UNAVAILABLE") return { tone: "bad", text: "Refreshing is unavailable right now." }
    return { tone: "bad", text: "The refresh could not be started. Please try again." }
  }
  if (collecting) return result?.joined ? { tone: "muted", text: "A collection is already running; this page will update when it finishes." } : null
  if (data?.lastError) {
    // With nothing saved, the page's sections already say the data is not available; the bar adds no error on top.
    if (!data.hasData) return null
    const why = ERROR_TEXT[data.lastError.code] ?? "an error occurred"
    return { tone: "muted", text: `The last refresh failed: ${why}. Showing the saved results.` }
  }
  return null
}
