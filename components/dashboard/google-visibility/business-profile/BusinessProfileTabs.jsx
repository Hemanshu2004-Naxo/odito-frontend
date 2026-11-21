"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"

const TABS = [
  { key: "overview", label: "Overview", href: "/app/google-visibility/business-profile" },
  { key: "reviews", label: "Reviews", href: "/app/google-visibility/business-profile/reviews" },
  { key: "posts", label: "Posts", href: "/app/google-visibility/business-profile/posts" },
]

/**
 * The Business Profile section switch from the design reference (Overview / Reviews / Posts), shared by the three pages. Each tab can carry a
 * small count badge ("43 actions", "52"); a tab without a number to show simply has no badge.
 *
 * @param {{ current: "overview" | "reviews" | "posts", badges?: Partial<Record<"overview" | "reviews" | "posts", string | null>> }} props
 */
export default function BusinessProfileTabs({ current, badges = {} }) {
  return (
    <nav aria-label="Business Profile sections" className="flex w-fit max-w-full flex-wrap gap-1.5 rounded-[14px] border border-line bg-card p-1" data-testid="bp-tabs">
      {TABS.map((t) => {
        const active = t.key === current
        const badge = badges[t.key]
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={active ? "page" : undefined}
            data-testid={`bp-tab-${t.key}`}
            className={cn(
              "inline-flex h-[38px] items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-bold transition-colors",
              "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
              active ? "bg-ink text-white" : "text-foreground hover:bg-nav-hover"
            )}
          >
            {t.label}
            {badge ? (
              <span className={cn("rounded-full px-[7px] py-px text-[11px] font-extrabold", active ? "bg-white/20 text-white" : "bg-track text-text-soft")}>{badge}</span>
            ) : null}
          </Link>
        )
      })}
    </nav>
  )
}
