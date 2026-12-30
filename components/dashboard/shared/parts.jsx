"use client"

import { useMemo } from "react"
import { AlertCircle, MessageSquareText } from "lucide-react"
import { cn } from "@/lib/utils"
import { usePageHeader } from "@/components/layout/page-header-context"
import { STATUS_LABELS, isActiveStatus } from "./format"

/** Small status marker. Colour only carries meaning: green = answered/complete, amber = partial, red = failed, neutral otherwise. */
const STATUS_TONE = {
  completed: "text-good-ink-strong",
  succeeded: "text-good-ink-strong",
  partial: "text-fair-ink",
  failed: "text-poor-ink",
  running: "text-foreground",
  queued: "text-text-faint",
  cancelled: "text-text-faint",
  skipped: "text-text-faint",
  pending: "text-text-faint",
}

export function StatusMark({ status, className }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-bold", STATUS_TONE[status] || "text-muted-foreground", className)}>
      <span className={cn("size-1.5 rounded-full bg-current", isActiveStatus(status) && "animate-pulse")} aria-hidden />
      {STATUS_LABELS[status] || status}
    </span>
  )
}

/** A figure: what it is, the number, and the denominator it was computed over (kept for screens that are not on key-number boxes). */
export function Figure({ label, value, basis, hint, tone }) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] font-bold text-text-soft">{label}</div>
      <div className={cn("mt-1 text-[32px] font-extrabold leading-none tracking-[-0.03em] tabular-nums", tone === "data" && value !== "—" && "text-good-ink-strong")}>
        {value}
      </div>
      {basis ? <div className="mt-1.5 text-[12px] text-text-faint tabular-nums">{basis}</div> : null}
      {hint ? <div className="mt-1 text-[12px] text-text-faint">{hint}</div> : null}
    </div>
  )
}

/**
 * The page's title, breadcrumb ("Dashboard / SEO / <crumb>"), a short right-hand note (`description`) and page buttons go to the shell header
 * (design reference); this renders nothing itself. Pass stable props (memoise `actions`) or the header is re-applied on every render.
 */
export function PageHeader({ title, description, actions, crumb = "AI search", crumbHref = null }) {
  const header = useMemo(() => ({
    title,
    breadcrumb: [{ label: "Dashboard", href: "/app/dashboard" }, { label: "SEO" }, crumbHref ? { label: crumb, href: crumbHref } : { label: crumb, current: true }],
    meta: description ? <span className="block max-w-[420px] text-right text-[12px] leading-[1.5] text-text-faint">{description}</span> : null,
    actions,
  }), [title, description, actions, crumb, crumbHref])
  usePageHeader(header)
  return null
}

export function Panel({ title, description, children, className, action }) {
  return (
    <section className={cn("rounded-section border border-line bg-card", className)}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-4 px-5 pt-[18px]">
          <div>
            {title ? <h2 className="m-0 text-[18px]">{title}</h2> : null}
            {description ? <p className="m-0 mt-0.5 text-[12px] text-text-faint">{description}</p> : null}
          </div>
          {action}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-section border-[1.5px] border-dashed border-line-hover bg-card p-8">
      <MessageSquareText className="size-5 text-text-faint" aria-hidden />
      <div>
        <h2 className="m-0 text-[16px]">{title}</h2>
        <p className="m-0 mt-1 max-w-xl text-[14px] text-text-soft">{children}</p>
      </div>
      {action}
    </div>
  )
}

export function ErrorNote({ children }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-[12px] border border-poor-border bg-poor-surface-soft px-3 py-2 text-[13px] text-poor-ink">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="space-y-4 skeleton-fade-in" aria-busy="true">
      <div className="h-8 w-64 rounded skeleton-base skeleton-shimmer" />
      <div className="grid grid-cols-2 gap-6 md:grid-cols-5">
        {[...Array(5)].map((_, i) => <div key={i} className="h-20 rounded skeleton-base skeleton-shimmer" />)}
      </div>
      <div className="h-64 rounded-section skeleton-base skeleton-shimmer" />
    </div>
  )
}

export function NoProject() {
  return <EmptyState title="Select a project">Choose a project in the sidebar to continue.</EmptyState>
}

/** A neutral / success note (ErrorNote's counterpart). `tone`: "info" | "success" | "warn". */
export function Notice({ children, tone = "info", className }) {
  const tones = {
    info: "border-info-border bg-info-surface text-[#1E40AF] dark:text-indigo",
    success: "border-good-border bg-good-surface text-good-ink-strong",
    warn: "border-fair-border bg-fair-surface-soft text-fair-ink",
  }
  return <div role="status" className={cn("rounded-[12px] border px-3 py-2 text-[13px]", tones[tone] || tones.info, className)}>{children}</div>
}

/** A small label pill; `tone` carries meaning only: success = approved / answered, warn = draft / partial, neutral otherwise. */
export function Pill({ children, tone = "neutral", className }) {
  const tones = {
    neutral: "border-line bg-track text-text-soft",
    success: "border-good-border-strong bg-good-surface-strong text-good-ink-strong",
    warn: "border-fair-border-strong bg-fair-surface text-fair-ink",
    danger: "border-poor-border-strong bg-poor-surface text-poor-ink",
  }
  return <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-extrabold", tones[tone] || tones.neutral, className)}>{children}</span>
}
