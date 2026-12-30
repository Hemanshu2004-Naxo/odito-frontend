"use client"

import { Sparkles } from "lucide-react"

/** The plain-language summary under the cards: buildTrafficStory()'s parts, with the key figures in bold. Nothing to say -> nothing drawn. */
export default function StoryBox({ parts }) {
  if (!parts?.length) return null
  return (
    <div className="flex items-start gap-3 rounded-tile border border-info-border bg-info-surface px-4 py-3.5" data-testid="th-story">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-teal text-white" aria-hidden>
        <Sparkles className="size-4" />
      </span>
      <p className="m-0 text-[14px] leading-[1.55] text-foreground">
        {parts.map((p, i) => (p.strong ? <strong key={i} className="font-extrabold">{p.text}</strong> : <span key={i}>{p.text}</span>))}
      </p>
    </div>
  )
}
