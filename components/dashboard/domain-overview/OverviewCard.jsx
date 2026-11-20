import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * The Domain Overview's card (design reference `.card`: white, 1px line, 20px radius, 20px padding, 14px between rows):
 * title (17px / 800) + one-line description, an optional control on the right, the body, and an optional footer link.
 * Shared with the Traffic, Competitors and Off-page pages.
 */
export default function OverviewCard({ title, description, action, footer, children, className, testId, titleId }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3.5 rounded-section border border-line bg-card p-5", className)} aria-labelledby={titleId} data-testid={testId}>
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={titleId} className="m-0 text-[17px] leading-tight">{title}</h2>
          {description ? <p className="m-0 text-[12px] text-text-faint">{description}</p> : null}
        </div>
        {action}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
      {footer ? <div className="mt-auto">{footer}</div> : null}
    </section>
  )
}

/** "All 101 keywords →" (reference `.more`: 13px / 700 indigo link with a trailing arrow). */
export function FooterLink({ href, children, testId }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 self-start rounded-sm text-[13px] font-bold text-indigo hover:text-indigo-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40" data-testid={testId}>
      {children} <span aria-hidden="true">→</span>
    </Link>
  )
}

/** A short explanatory sentence under a table or chart (12px; red and semibold when it reports a problem). */
export function Note({ children, tone, className, testId }) {
  if (!children) return null
  return <p className={cn("m-0 text-[12px] leading-[1.5]", tone === "bad" ? "font-semibold text-poor-ink" : "text-text-soft", className)} data-testid={testId}>{children}</p>
}
