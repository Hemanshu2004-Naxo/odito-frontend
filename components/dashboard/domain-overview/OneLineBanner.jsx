"use client"

import Link from "next/link"
import { Sparkles } from "lucide-react"

/**
 * "In one line": the page's headline — which way Google traffic is going and the single biggest fix — with a button to that fix.
 * `line` is buildOneLine(); while its sources load a skeleton stands in, and with nothing to say the banner is not drawn.
 */
export default function OneLineBanner({ line, loading }) {
  if (!line && !loading) return null
  return (
    <section
      aria-label="In one line"
      className="flex flex-wrap items-center gap-4 rounded-section bg-[#0B1E4B] px-5 py-[18px] text-white dark:ring-1 dark:ring-white/10"
      data-testid="do-one-line"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-cyan text-[#0B1E4B]" aria-hidden>
        <Sparkles className="size-5" strokeWidth={2.2} />
      </span>
      <div className="flex min-w-[260px] flex-1 flex-col gap-1">
        <p className="m-0 text-[12px] font-extrabold uppercase tracking-[0.08em] text-mint">In one line</p>
        {line ? (
          <p className="m-0 text-[16px] leading-[1.5] text-white" data-testid="do-one-line-text">{line.text}</p>
        ) : (
          <div className="mt-1.5 space-y-1.5" aria-hidden><div className="h-4 w-full animate-pulse rounded bg-white/15 motion-reduce:animate-none" /><div className="h-4 w-2/3 animate-pulse rounded bg-white/15 motion-reduce:animate-none" /></div>
        )}
      </div>
      {line?.cta ? (
        <Link
          href={line.cta.href}
          className="inline-flex h-[42px] shrink-0 items-center justify-center rounded-control bg-mint px-4 text-[13px] font-extrabold text-on-mint transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/70"
          data-testid="do-one-line-cta"
        >
          {line.cta.label}
        </Link>
      ) : null}
    </section>
  )
}
