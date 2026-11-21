/**
 * Pure helpers behind the Posts page (design reference "Google data — Posts"): the five boxes, the type and status of a post, and what a
 * row shows. They are worked out from what the page already fetched (the posts list, its summary, the newest post) — nothing is requested here
 * and nothing is invented: a post whose views Google has not reported yet shows a dash, never 0.
 *
 * NOT here: "Scheduled" and "Draft" posts (the Google API only returns live / processing / rejected ones), the "▲ 22% vs last month" change,
 * and the AI "post ideas" (no backend for them).
 */

export const MISSING = "—"
const isNum = (v) => typeof v === "number" && Number.isFinite(v)
export const formatCount = (n) => (isNum(n) ? n.toLocaleString("en-US") : MISSING)

/** Google's topic types in the reference's words, with the tone each is drawn in. */
export const TOPICS = Object.freeze({
  STANDARD: { label: "Update", tone: "blue" },
  EVENT: { label: "Event", tone: "violet" },
  OFFER: { label: "Offer", tone: "good" },
  ALERT: { label: "Alert", tone: "poor" },
})
export const topicOf = (type) => TOPICS[type] || TOPICS.STANDARD

export const STATES = Object.freeze({
  LIVE: { label: "Live", tone: "good" },
  PROCESSING: { label: "Processing", tone: "fair" },
  REJECTED: { label: "Rejected", tone: "poor" },
  LOCAL_POST_STATE_UNSPECIFIED: { label: "Published", tone: "muted" },
})
export const stateOf = (state) => STATES[state] || STATES.LIVE

/** The status pills above the table. `value` is what the server's `state` filter takes. */
export const STATUS_FILTERS = Object.freeze([
  { value: "ALL", label: "All", dot: null },
  { value: "LIVE", label: "Live", dot: "good" },
  { value: "PROCESSING", label: "Processing", dot: "fair" },
  { value: "REJECTED", label: "Rejected", dot: "poor" },
])

export const SORT_NOTE = Object.freeze({ newest: "Newest first", oldest: "Oldest first", most_viewed: "Most viewed first", most_clicked: "Most clicked first" })

/** Whole days since an ISO date; null for a missing or future date. */
export function daysSince(iso, now = Date.now()) {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (Number.isNaN(t) || t > now) return null
  return Math.floor((now - t) / 86_400_000)
}

/**
 * The five boxes. `summary` is the posts endpoint's summary; `lastPostIso` the newest post's create time (its own request, so it does not
 * change with the filters). Views and clicks are dashes until a post has been measured.
 */
export function postBoxes(summary, lastPostIso, now = Date.now()) {
  const s = summary || {}
  const measured = s.postsWithMetrics === undefined || s.postsWithMetrics > 0 || !s.totalPosts
  return {
    total: isNum(s.totalPosts) ? s.totalPosts : null,
    live: isNum(s.livePosts) ? s.livePosts : null,
    views: measured && isNum(s.totalViews) ? s.totalViews : null,
    clicks: measured && isNum(s.totalActions) ? s.totalActions : null,
    measured,
    lastDays: daysSince(lastPostIso, now),
    lastIso: lastPostIso || null,
  }
}

/** One short line under the post text for an event or an offer (title + dates, or the coupon), "" when there is none. */
export function detailLine(post) {
  if (post?.event?.title) {
    const sd = post.event.schedule?.start_date
    const date = sd?.year ? ` · ${sd.year}-${String(sd.month).padStart(2, "0")}-${String(sd.day).padStart(2, "0")}` : ""
    return `${post.event.title}${date}`
  }
  if (post?.offer?.coupon_code) return `Coupon ${post.offer.coupon_code}`
  return ""
}

/** The row's figures. Views and clicks are only real once Google reported them for this post (`metrics_last_synced_at`). */
export function postRow(post) {
  const measured = Boolean(post?.metrics_last_synced_at)
  const cta = post?.call_to_action
  return {
    topic: topicOf(post?.topic_type),
    state: stateOf(post?.state),
    measured,
    views: measured ? (isNum(post?.views_search) ? post.views_search : 0) : null,
    clicks: measured ? (isNum(post?.actions_call_to_action) ? post.actions_call_to_action : 0) : null,
    detail: detailLine(post),
    rejected: post?.state === "REJECTED",
    cta: cta?.action_type && cta.action_type !== "ACTION_TYPE_UNSPECIFIED" && cta.url ? cta : null,
  }
}
