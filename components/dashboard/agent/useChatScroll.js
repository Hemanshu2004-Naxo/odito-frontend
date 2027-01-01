"use client"

import { useCallback, useEffect, useRef, useState } from 'react'

const SMOOTH_MS = 500
const END_GAP = 16

/**
 * Scrolling of an open chat. A new message (`turnKey`) moves to the top of the view and its answer fills the space under
 * it; when the answer outgrows the view, the view follows its end, unless the owner scrolled up to read. `showJump`: the
 * end of the chat is out of view.
 */
export function useChatScroll(turnKey) {
  const scrollerRef = useRef(null)
  const turnRef = useRef(null)
  const endRef = useRef(null)
  const state = useRef({ following: true, smoothUntil: 0, top: 0, opened: false })
  const [showJump, setShowJump] = useState(false)

  /** How far the end of the last answer is below the view (negative: in view). Suggestions under it do not count, so they never move the text. */
  const endBelow = useCallback(() => {
    const box = scrollerRef.current; const end = endRef.current
    const tail = turnRef.current?.querySelector('[data-chat-tail]')
    return box && end ? (tail ? tail.getBoundingClientRect().top : end.getBoundingClientRect().bottom) + END_GAP - box.getBoundingClientRect().bottom : 0
  }, [])

  useEffect(() => {
    const box = scrollerRef.current; const turn = turnRef.current
    if (!turnKey || !box || !turn) return
    const by = turn.getBoundingClientRect().top - box.getBoundingClientRect().top
    const s = state.current
    s.following = true
    // Opening a chat goes straight to its newest message; a message sent in it glides up.
    if (Math.abs(by) > 2) {
      if (s.opened) s.smoothUntil = Date.now() + SMOOTH_MS
      box.scrollTo?.({ top: box.scrollTop + by, behavior: s.opened ? 'smooth' : 'auto' })
    }
    s.opened = true
  }, [turnKey])

  useEffect(() => {
    const turn = turnRef.current
    if (!turnKey || !turn || typeof ResizeObserver === 'undefined') return undefined
    const onGrow = () => {
      const s = state.current; const below = endBelow()
      if (s.following && below > 0 && Date.now() > s.smoothUntil) scrollerRef.current.scrollTop += below
      else setShowJump(below > 40 && !s.following)
    }
    const observer = new ResizeObserver(onGrow)
    // The turn itself has a minimum height; what grows is its content.
    observer.observe(turn.firstElementChild || turn)
    return () => observer.disconnect()
  }, [turnKey, endBelow])

  const onScroll = useCallback(() => {
    const box = scrollerRef.current; const s = state.current
    if (!box) return
    const below = endBelow()
    if (below <= 4) s.following = true
    else if (box.scrollTop < s.top - 2) s.following = false
    s.top = box.scrollTop
    setShowJump(below > 40 && !s.following)
  }, [endBelow])

  const jumpToEnd = useCallback(() => {
    const box = scrollerRef.current; const s = state.current
    if (!box) return
    s.following = true; s.smoothUntil = Date.now() + SMOOTH_MS
    box.scrollTo?.({ top: box.scrollTop + endBelow(), behavior: 'smooth' })
    setShowJump(false)
  }, [endBelow])

  return { scrollerRef, turnRef, endRef, onScroll, showJump, jumpToEnd }
}
