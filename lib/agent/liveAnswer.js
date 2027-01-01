/**
 * The agent's answer while it is being written. Each `agent:run:text` event says "replace everything from `offset` on
 * with `text`" for one model turn. Returns the new { turn, text, note } (or `prev` when the event changes nothing).
 * `note`: the agent went on to use a tool, so this text was a remark on the way, not the answer.
 */
export function applyAnswerText(prev, { turn, offset, text } = {}) {
  if (!Number.isInteger(turn) || !Number.isInteger(offset) || typeof text !== 'string') return prev
  if (prev && turn < prev.turn) return prev
  const base = prev?.turn === turn ? prev.text : ''
  // A piece before this one was missed (page just opened): wait for the next event that carries the whole text.
  if (offset > base.length) return prev
  return { turn, text: base.slice(0, offset) + text, note: false }
}

/**
 * The next piece of a live answer to show: a few whole words more, faster the further the screen is behind, so text
 * that arrives in bursts still flows. When the text changed instead of growing, it goes on from what both share.
 */
export function nextReveal(shown, target) {
  let from = shown.length
  if (!target.startsWith(shown)) { from = 0; while (from < shown.length && shown[from] === target[from]) from += 1 }
  const words = target.slice(from).match(/\s*\S+|\s+$/g) || []
  const take = Math.max(1, Math.ceil(words.length / 10))
  return target.slice(0, from + words.slice(0, take).join('').length)
}

/**
 * Half-written Markdown made presentable: an open **bold** or `code` is closed, and a last line that is still only a
 * marker ("-", "##", "|  a | b") waits until it can be drawn as what it will be. Without this, markers flash by.
 */
export function tidyPartialMarkdown(text) {
  const cut = text.lastIndexOf('\n') + 1
  let last = text.slice(cut)
  const t = last.trim()
  if (/^([-*•]|#{1,4}|\d+[.)]?|-{2,}|\*{2,}|_{2,})$/.test(t) || (t.startsWith('|') && !/^\|.*\|$/.test(t))) return text.slice(0, cut).trimEnd()
  const count = (re) => (last.match(re) || []).length
  if (count(/`/g) % 2) last = last.endsWith('`') ? last.slice(0, -1) : `${last}\``
  else if (count(/\*\*/g) % 2) last = /\*\*\s*$/.test(last) ? last.replace(/\*\*\s*$/, '') : `${last.replace(/\*$/, '').trimEnd()}**`
  return text.slice(0, cut) + last
}
