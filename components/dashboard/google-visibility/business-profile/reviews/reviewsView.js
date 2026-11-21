/**
 * Pure helpers behind the Reviews list (design reference "Google data — Reviews"): the five boxes, the rating bars, the topics panel and
 * the status of a review row. They are worked out from what the page already fetched (the rating endpoint, the review list, the review
 * analytics themes) — nothing is requested here and nothing is invented: what Google or Odito did not return is a dash or left out.
 *
 * NOT here: "new this month", "reply within 2 days" targets, AI-drafted replies — no data / no backend for them.
 */

import { hasReply } from "@/lib/businessProfileReviews"

export const MISSING = "—"
const isNum = (v) => typeof v === "number" && Number.isFinite(v)
export const formatCount = (n) => (isNum(n) ? n.toLocaleString("en-US") : MISSING)

/** Reviews stored in Odito for this location (what the list and replied count are about); Google's own total only when that is all there is. */
export function reviewsTotal(rating) {
  if (isNum(rating?.syncedReviewCount)) return rating.syncedReviewCount
  return isNum(rating?.totalReviewCount) ? rating.totalReviewCount : null
}

/**
 * The five boxes' figures. `waiting` = stored reviews without a reply; `low` = 1–3 star reviews; `replyRate` = replied / stored (whole percent).
 * Any figure that cannot be worked out from real numbers is null.
 */
export function reviewBoxes(rating) {
  const total = reviewsTotal(rating)
  const replied = isNum(rating?.repliedCount) ? rating.repliedCount : null
  const dist = rating?.distribution
  const low = dist && [1, 2, 3].every((k) => isNum(dist[k])) ? dist[1] + dist[2] + dist[3] : null
  return {
    average: isNum(rating?.averageRating) ? rating.averageRating : null,
    googleTotal: isNum(rating?.totalReviewCount) ? rating.totalReviewCount : null,
    total,
    replied,
    waiting: total !== null && replied !== null ? Math.max(0, total - replied) : null,
    low,
    replyRate: total && replied !== null ? Math.round((replied / total) * 100) : null,
  }
}

/** Star bars 5 → 1 with each row's width against the biggest row. null when the endpoint gave no distribution. */
export function distributionRows(distribution) {
  if (!distribution) return null
  const counts = [5, 4, 3, 2, 1].map((s) => ({ stars: s, count: isNum(distribution[s]) ? distribution[s] : 0 }))
  const max = Math.max(...counts.map((c) => c.count))
  if (max <= 0) return null
  return counts.map((c) => ({ ...c, width: c.count > 0 ? Math.max(1, Math.round((c.count / max) * 100)) : 0, tone: c.stars >= 4 ? "good" : c.stars === 3 ? "fair" : "poor" }))
}

/** "What patients mention": the most-mentioned themes with their dominant tone. `themes` = review analytics `themes` ({ status, items }). */
export function topicRows(themes, max = 7) {
  if (!themes || themes.status !== "ok" || !Array.isArray(themes.items)) return []
  return [...themes.items]
    .sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0) || String(a.name).localeCompare(String(b.name)))
    .slice(0, max)
    .map((t) => {
      const pos = t.positivePercent || 0, neg = t.negativePercent || 0
      const tone = pos > neg ? "good" : neg > pos ? "poor" : "fair"
      return { id: t.id ?? t.name, name: t.name, count: t.reviewCount, tone, label: tone === "good" ? "Positive" : tone === "poor" ? "Negative" : "Mixed" }
    })
}

/** What a review row shows: replied or not, the left-edge tone, and the star text. */
export function reviewRow(review) {
  const replied = hasReply(review)
  const stars = Number(review.star_rating) || 0
  return {
    replied,
    stars,
    starText: "★".repeat(Math.max(0, Math.min(5, stars))) + "☆".repeat(5 - Math.max(0, Math.min(5, stars))),
    edge: stars <= 2 ? "poor" : stars === 3 ? "fair" : replied ? "good" : "blue",
    starTone: stars >= 4 ? "fair" : stars === 3 ? "fair" : "poor",
  }
}
