"use client"

import {
  Briefcase, CircleHelp, ExternalLink, FileText, GraduationCap, Image as ImageIcon, Layers, Map as MapIcon, MapPin, MessagesSquare,
  Search, ShoppingBag, Sparkles, Star, StarHalf, Users, Video, BookOpen, Clapperboard,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { MISSING, formatCompact, formatExact } from "../domain-overview/format"
import { MAX_SERP_ICONS } from "./constants"
import Sparkline from "./Sparkline"

/** One mark per cell kind (design reference "All keywords" table). Missing values are always "—" (never 0). */

const INTENT_STYLE = {
  informational: "bg-blue-surface text-blue-ink",
  navigational: "bg-violet-surface text-accent-violet",
  commercial: "bg-fair-surface text-fair-ink",
  transactional: "bg-good-surface-strong text-good-ink-strong",
}

/** The intent tag: the reference's plain-language name ("Learn", "Find a place", …); the provider's term is in the tooltip. */
export function IntentBadge({ intent }) {
  if (!intent) return <span className="text-text-faint">{MISSING}</span>
  return (
    <span
      title={`${intent.label} — ${intent.hint}`}
      data-testid="ok-intent"
      data-intent={intent.value}
      className={cn("inline-block cursor-default whitespace-nowrap rounded-md px-2 py-[3px] text-[11px] font-bold", INTENT_STYLE[intent.value])}
    >
      {intent.short}
    </span>
  )
}

/** Position band (design reference colours): #1–3 green, #4–10 blue, #11–20 yellow ("quick wins"), #21+ red. */
export function positionBand(position) {
  if (position === null || position === undefined) return null
  if (position <= 3) return "b1"
  if (position <= 10) return "b2"
  if (position <= 20) return "b3"
  return "b4"
}

export const BAND_STYLE = {
  b1: { chip: "border-good-border-strong bg-good-surface-strong text-good-ink-strong", tile: "bg-good-surface-strong text-good-ink-strong" },
  b2: { chip: "border-blue-border bg-blue-surface text-blue-ink", tile: "bg-blue-surface text-blue-ink" },
  b3: { chip: "border-fair-border-strong bg-fair-surface text-fair-ink", tile: "bg-fair-surface text-fair-ink" },
  b4: { chip: "border-poor-border-strong bg-poor-surface text-poor-ink", tile: "bg-poor-surface text-poor-ink" },
}

/** The position as a coloured "#N" chip. */
export function PositionCell({ row }) {
  const band = positionBand(row.position)
  if (!band) return <span className="text-text-faint" data-testid="ok-position">{MISSING}</span>
  return (
    <span
      className={cn("inline-flex h-7 min-w-10 items-center justify-center rounded-lg border px-2 text-[14px] font-extrabold tabular-nums", BAND_STYLE[band].chip)}
      data-testid="ok-position"
      data-band={band}
    >
      #{row.position}
    </span>
  )
}

/** A non-organic result (snippet, local pack, …) gets a small tag; the norm (organic) shows nothing. */
export function ResultTypeTag({ row }) {
  if (!row.resultType) return null
  return (
    <span className="rounded-[5px] border border-line px-1 text-[10px] font-bold leading-4 text-text-faint" data-testid="ok-result-type" title={`This ranking is a ${row.resultType.label} result, not a standard organic link`}>
      {row.resultType.label}
    </span>
  )
}

/** How the position moved since the previous check: NEW (blue), ▲n (green), ▼n (red), – (unchanged or unknown). */
export function ChangeText({ change }) {
  const kind = change?.kind
  if (kind === "new") return <span className="text-[12px] font-extrabold text-blue-ink" aria-label="New keyword" data-testid="ok-change-new">NEW</span>
  if (kind === "up") return <span className="text-[12px] font-extrabold text-good-ink-strong" aria-label={`Up ${change.amount}`} data-testid="ok-change-up">▲{change.amount}</span>
  if (kind === "down") return <span className="text-[12px] font-extrabold text-poor-ink" aria-label={`Down ${change.amount}`} data-testid="ok-change-down">▼{change.amount}</span>
  return <span className="text-[12px] font-extrabold text-text-faint" aria-label={kind === "same" ? "No change" : "Change unknown"} data-testid="ok-change-none">–</span>
}

/**
 * Compact volume (exact in the title); hovering shows the last 12 months as a sparkline. The popover is plain CSS (group-hover), not a
 * Radix tooltip, so a page of 100 rows mounts nothing extra. It is a pointer-only extra: the same figures are in the expanded row's
 * chart and table, which work with a keyboard.
 */
export function VolumeCell({ row }) {
  const text = <span className="text-[13px] tabular-nums text-text-soft" data-testid="ok-volume">{formatCompact(row.volume)}</span>
  const hasTrend = row.monthly.filter((m) => m.volume !== null).length >= 2
  if (!hasTrend) return <span title={formatExact(row.volume)}>{text}</span>
  return (
    <span className="group relative inline-block cursor-default" title={`${formatExact(row.volume)} searches / month`}>
      <span className="underline decoration-dotted decoration-line-strong underline-offset-4">{text}</span>
      <span
        aria-hidden
        data-testid="ok-trend-popover"
        className="pointer-events-none invisible absolute bottom-full right-0 z-30 mb-1.5 w-44 rounded-md bg-foreground px-3 py-2 text-left text-xs text-background opacity-0 shadow-md transition-opacity group-hover:visible group-hover:opacity-100"
      >
        <span className="mb-1 block text-[11px] font-medium">{formatExact(row.volume)} searches / month</span>
        <Sparkline points={row.monthly} className="h-9 w-full text-background" />
        <span className="mt-1 flex justify-between text-[10px] opacity-80"><span>{row.monthly[0]?.label}</span><span>{row.monthly.at(-1)?.label}</span></span>
      </span>
    </span>
  )
}

/** Keyword difficulty as a pill: "Easy · 4" (band colour); "—" when unknown. */
export function KdCell({ row }) {
  if (row.difficulty === null) return <span className="text-text-faint">{MISSING}</span>
  const band = row.kdBand
  return (
    <span
      className={cn("inline-block whitespace-nowrap rounded-full px-2 py-[3px] text-[11px] font-extrabold tabular-nums", band?.pill ?? "bg-track text-text-soft")}
      title={band ? `${band.label} to rank for (0–100)` : undefined}
      data-testid="ok-kd"
      data-band={band?.key}
    >
      {band ? `${band.label} · ` : ""}{row.difficulty}
    </span>
  )
}

/** Estimated monthly visits (exact figure in the tooltip). */
export function TrafficCell({ row }) {
  return <span className="text-[13px] tabular-nums" title={formatExact(row.traffic)} data-testid="ok-traffic">{formatCompact(row.traffic)}</span>
}

/** The ranking page: the path truncated, the full URL on hover, opening in a new tab. */
export function UrlCell({ row, className }) {
  if (!row.path) return <span className="text-text-faint">{MISSING}</span>
  return row.url ? (
    <a href={row.url} target="_blank" rel="noopener noreferrer" className={cn("block truncate text-[11px] text-indigo underline-offset-2 hover:underline", className)} title={row.url} data-testid="ok-url">
      {row.path}<span className="sr-only"> (opens in a new tab)</span>
    </a>
  ) : (
    <span className={cn("block truncate text-[11px] text-indigo", className)} title={row.path}>{row.path}</span>
  )
}

export const FEATURE_ICON = {
  ai_overview: Sparkles,
  featured_snippet: FileText,
  local_pack: MapPin,
  map: MapIcon,
  people_also_ask: CircleHelp,
  knowledge_graph: BookOpen,
  images: ImageIcon,
  video: Video,
  short_videos: Clapperboard,
  discussions_and_forums: MessagesSquare,
  google_reviews: Star,
  third_party_reviews: StarHalf,
  popular_products: ShoppingBag,
  scholarly_articles: GraduationCap,
  jobs: Briefcase,
  perspectives: Users,
  related_searches: Search,
}

/** Up to four feature icons (each named for screen readers and in a native tooltip), then "+N" listing the rest. */
export function SerpFeatureIcons({ features }) {
  if (!features.length) return <span className="text-text-faint">{MISSING}</span>
  const shown = features.slice(0, MAX_SERP_ICONS)
  const rest = features.slice(MAX_SERP_ICONS)
  return (
    <span className="inline-flex items-center gap-1" data-testid="ok-serp">
      {shown.map((f) => {
        const Icon = FEATURE_ICON[f.key] ?? Layers
        return (
          <span key={f.key} role="img" aria-label={f.label} title={f.label} className="grid size-6 cursor-default place-items-center rounded-md bg-track text-text-soft">
            <Icon className="size-3.5" aria-hidden />
          </span>
        )
      })}
      {rest.length ? (
        <span
          role="img"
          className="cursor-default rounded-md bg-track px-1.5 py-1 text-[11px] font-bold text-text-soft"
          aria-label={`${rest.length} more: ${rest.map((f) => f.label).join(", ")}`}
          title={rest.map((f) => f.label).join(", ")}
        >
          +{rest.length}
        </span>
      ) : null}
    </span>
  )
}

/** The keyword as a link to Google's results for it (new tab) when the provider gave the results URL; plain text otherwise. */
export function KeywordLink({ row }) {
  if (!row.googleUrl) return <span className="block truncate text-[13px] font-bold">{row.keyword}</span>
  return (
    <a href={row.googleUrl} target="_blank" rel="noopener noreferrer" className="group inline-flex min-w-0 max-w-full items-center gap-1 text-[13px] font-bold underline-offset-2 hover:underline" data-testid="ok-keyword-link" title={row.keyword}>
      <span className="truncate">{row.keyword}</span>
      <ExternalLink className="size-3 shrink-0 text-text-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
      <span className="sr-only">(search results open in a new tab)</span>
    </a>
  )
}
