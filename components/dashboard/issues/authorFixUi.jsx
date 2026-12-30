"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, Copy } from "lucide-react"
import { TONES } from "./FixPanelParts"

// Building blocks of the Author & Schema fix panel and the author profile form. Type: 14px body/secondary, 12px meta
// only, weights 400/600; spacing on the 4/8 grid; every control at least 44px high with a visible focus ring; one solid
// accent hue for the primary action; hover changes are instant (no colour transitions).

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a78bfa]"
export const LABEL = "text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground"
export const BODY = "text-[14px] leading-[1.6] text-foreground/80"
export const META = "text-[12px] leading-[1.4] text-muted-foreground"
export const CARD = "rounded-xl border border-border bg-card/60 p-4"
export const INSET = "rounded-lg border border-border bg-background/50 p-4"
export const BTN = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border bg-muted px-4 text-[14px] font-semibold text-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`
export const PRIMARY = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#7730ed] px-4 text-[14px] font-semibold text-white hover:bg-[#6626d6] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`
export const DANGER = `${BTN} text-[#ff6080]`
export const INPUT = `w-full min-h-[44px] rounded-lg border bg-background px-3 py-2 text-[14px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]/70`
export const ERROR_TEXT = "mt-1 text-[12px] leading-[1.4] text-[#ff6080]"

/** Status of an issue or the plan: a meaningful state, not decoration. */
export function StatusChip({ tone = "muted", children, ...rest }) {
  return <span {...rest} className={`inline-flex items-center rounded-full border px-2 py-1 text-[12px] font-semibold leading-none ${TONES[tone] || TONES.muted}`}>{children}</span>
}

/** true only after `flag` has stayed true for `ms`: a load that finishes quickly shows no loader at all. */
export function useAfterDelay(flag, ms = 120) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!flag) { setOn(false); return undefined }
    const t = setTimeout(() => setOn(true), ms)
    return () => clearTimeout(t)
  }, [flag, ms])
  return on
}

/** What happened and what to do next; unexpected errors also offer their details to copy for support. */
export function ErrorNotice({ info, onRetry, retryLabel = "Try again", onReload, reloadLabel }) {
  const [copied, setCopied] = useState(false)
  if (!info) return null
  const copy = async () => {
    try { await navigator.clipboard.writeText(info.details || `${info.title}: ${info.message}`); setCopied(true) } catch { setCopied(false) }
  }
  return (
    <div role="alert" data-testid="fix-error" className={`rounded-lg border p-4 ${TONES[info.tone] || TONES.bad}`}>
      <p className="flex items-center gap-2 text-[14px] font-semibold"><AlertTriangle size={16} aria-hidden="true" /> {info.title}</p>
      <p className="mt-1 text-[14px] leading-[1.6]">{info.message}</p>
      {info.updatePlugin && <p className="mt-2 text-[14px] leading-[1.6]">Download the current Odito plugin under Settings → Connected accounts → WordPress and upload it on your site.</p>}
      {(onRetry || onReload || info.technical) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {onRetry && <button type="button" className={BTN} onClick={onRetry}>{retryLabel}</button>}
          {onReload && <button type="button" className={BTN} onClick={onReload}>{reloadLabel}</button>}
          {info.technical && <button type="button" className={BTN} onClick={copy}><Copy size={16} aria-hidden="true" /> {copied ? "Copied" : "Copy error details"}</button>}
        </div>
      )}
    </div>
  )
}

/** Scroll that honours prefers-reduced-motion. */
export function scrollToEl(el) {
  if (!el?.scrollIntoView) return
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
}
