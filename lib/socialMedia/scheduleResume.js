/**
 * "Schedule post" -> "Connect Instagram" -> back to the SAME post with the date, time and timezone the customer chose.
 *
 * The Meta connect flow can only return to a fixed page (the backend's RETURN_TARGETS: Connect Accounts, where the Page is
 * chosen), so the way back is kept in this browser tab's sessionStorage: the post id and topic and the three schedule fields -
 * nothing secret, nothing sent anywhere. It expires after an hour and is cleared once the post is scheduled.
 */
const KEY = 'odito.social.resumeSchedule'
const MAX_AGE_MS = 60 * 60 * 1000

const store = () => (typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null)

export function saveScheduleResume({ itemId, topic = '', platform, date = '', time = '', timezone = '' }) {
  const s = store()
  if (!s || !itemId) return
  s.setItem(KEY, JSON.stringify({ itemId, topic, platform, date, time, timezone, savedAt: Date.now() }))
}

export function loadScheduleResume({ now = Date.now() } = {}) {
  const s = store()
  if (!s) return null
  try {
    const value = JSON.parse(s.getItem(KEY) || 'null')
    if (!value?.itemId || !(now - value.savedAt < MAX_AGE_MS)) return null
    return value
  } catch {
    return null
  }
}

export function clearScheduleResume() {
  store()?.removeItem(KEY)
}

/** The calendar link that reopens the post with its Schedule step open. */
export const resumeHref = (resume) => `/app/social-media/content-calendar?post=${encodeURIComponent(resume.itemId)}&schedule=1`
