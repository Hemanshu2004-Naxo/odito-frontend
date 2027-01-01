"use client"

import { useEffect, useRef, useState } from 'react'
import { tidyPartialMarkdown, nextReveal } from '@/lib/agent/liveAnswer'
import { AgentMarkdown } from './parts'

const STEP_MS = 40
const FADE_MS = 600

const calmScreen = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches

/**
 * The agent's answer. One that is written while the owner watches flows in word by word, each word fading in; an answer
 * that was already there is simply shown. `onSettled(true)` once all of it is on screen. `cutShort`: the owner
 * stopped it, so it may end in the middle of a **bold** word.
 */
export default function LiveAnswer({ text, working, cutShort = false, muted = false, onSettled }) {
  const target = text || ''
  // Stays true after the run ends, so the last words finish flowing instead of popping in.
  const [live, setLive] = useState(false)
  if (working && !live) setLive(true)
  const [calm] = useState(calmScreen)
  const [shown, setShown] = useState('')
  const [faded, setFaded] = useState(false)
  const targetRef = useRef(target)
  useEffect(() => { targetRef.current = target })
  const flowing = live && !calm && shown !== target
  useEffect(() => {
    if (!flowing) return undefined
    const timer = setInterval(() => setShown((s) => nextReveal(s, targetRef.current)), STEP_MS)
    return () => clearInterval(timer)
  }, [flowing])
  useEffect(() => { onSettled?.(!flowing) }, [flowing, onSettled])
  const done = !working && !flowing
  useEffect(() => {
    if (!done) { setFaded(false); return undefined }
    const timer = setTimeout(() => setFaded(true), FADE_MS) // the last words have faded in: plain text from here
    return () => clearTimeout(timer)
  }, [done])

  const visible = live && !calm ? shown : target
  if (!visible) return null
  return (
    <div className={muted ? 'text-text-soft' : undefined}>
      <AgentMarkdown text={done && !cutShort ? visible : tidyPartialMarkdown(visible)} fade={live && !calm && !(done && faded)} />
    </div>
  )
}
