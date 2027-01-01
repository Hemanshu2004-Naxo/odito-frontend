/**
 * The readable address of a chat: `/app/agent?chat=find-my-most-important-open-seo-issues-2b7873`: the first words of
 * its first message, then the last 6 characters of the chat's id, which are what finds it (the words are only for people).
 * Links with the whole id (`?run=<id>`, from e-mails, WordPress and older bookmarks) keep working.
 */
const KEY = /(?:^|-)([0-9a-f]{6})$/
const SLUG_MAX = 48

// Full ids seen in this tab, so opening a known chat needs no lookup by its short key.
const fullIds = new Map()

export function chatSlug(title) {
  const words = String(title || '').normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  let out = ''
  for (const w of words) {
    if (out && out.length + 1 + w.length > SLUG_MAX) break
    out = out ? `${out}-${w}` : w.slice(0, SLUG_MAX)
  }
  return out || 'chat'
}

/** The `?chat=` query of a chat; remembers its full id. */
export function chatQuery(id, title) {
  const key = String(id).slice(-6).toLowerCase()
  fullIds.set(key, id)
  return `?chat=${chatSlug(title)}-${key}`
}

/** The id to load for the current address: a full id, or the 6-character key the server looks up. null = no chat open. */
export function chatIdFrom(params) {
  const chat = params.get('chat')
  if (!chat) return params.get('run')
  const key = KEY.exec(chat.toLowerCase())?.[1]
  return key ? fullIds.get(key) || key : chat
}
