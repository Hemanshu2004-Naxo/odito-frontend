"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"
import { ringOffset } from "./homeData"

/**
 * Building blocks repeated across the Dashboard (design reference
 * "Dashboard — Overview"). Kept here, not in components/ui, because they are
 * the Dashboard's own compositions of the shared tokens.
 */

/** 36px round icon bubble in a solid colour (card headers). */
export function IconBubble({ icon: Icon, color = "var(--ink)", size = 36 }) {
  return (
    <span
      aria-hidden="true"
      className="flex flex-none items-center justify-center rounded-full text-white"
      style={{ width: size, height: size, background: color }}
    >
      <Icon className="size-[17px]" strokeWidth={2.2} />
    </span>
  )
}

/** The small outlined "View report" link in a card header (13px / 700, 10px radius). */
export function HeaderLink({ href, children = "View report" }) {
  return (
    <Link
      href={href}
      className="whitespace-nowrap rounded-md border border-line px-3 py-[7px] text-[13px] font-bold text-foreground transition-colors hover:border-line-hover hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
    >
      {children}
    </Link>
  )
}

/** The ink "go to page" button at the bottom of a card (reference `.vd`: 36px, 10px radius). */
export function CardFooterLink({ href, children }) {
  return (
    <Link
      href={href}
      className="mt-auto inline-flex h-9 items-center self-start rounded-md bg-ink px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-ink-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40"
    >
      {children}
    </Link>
  )
}

/**
 * Dashboard card: white, 1px line, 22px radius, 22px padding.
 * Header = icon bubble + 17px / 800 title (+ 12px subtitle) + optional action.
 */
export function DashCard({ icon, iconColor, title, subtitle, action, className, children, gap = "gap-3.5", as: Tag = "section", labelledBy }) {
  return (
    <Tag aria-labelledby={labelledBy} className={cn("flex min-w-0 flex-col rounded-card border border-line bg-card p-[22px]", gap, className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-center gap-3">
          {icon && <IconBubble icon={icon} color={iconColor} />}
          <div className="flex min-w-[160px] flex-1 flex-col">
            <h3 id={labelledBy} className="m-0 text-[17px] leading-tight">{title}</h3>
            {subtitle && <span className="text-[12px] text-text-faint">{subtitle}</span>}
          </div>
          {action}
        </div>
      )}
      {children}
    </Tag>
  )
}

/** Plain-text card used inside the DataForSEO block (reference `.card` + `.ch`). */
export function PlainCard({ title, subtitle, aside, className, children }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3.5 rounded-card border border-line bg-card p-[22px]", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span className="flex flex-col gap-0.5">
          <h3 className="m-0 text-[17px] leading-tight">{title}</h3>
          {subtitle && <span className="text-[12px] text-text-faint">{subtitle}</span>}
        </span>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** Score ring (reference: 64px / r 26 / 7px stroke, or 72px / r 30). */
export function Ring({ score, size = 64, stroke = 7, color, label }) {
  const r = size / 2 - stroke / 2 - 1.5
  const c = 2 * Math.PI * r
  const shown = score === null || score === undefined ? "—" : Math.round(score)
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? `Score ${shown} out of 100`} className="flex-none">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--meter-track)" strokeWidth={stroke} />
      {score !== null && score !== undefined && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c.toFixed(1)}
          strokeDashoffset={ringOffset(score, c)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
      <text x="50%" y="50%" dy="0.36em" textAnchor="middle" fontSize={size > 66 ? 20 : 18} fontWeight="800" fill="currentColor">
        {shown}
      </text>
    </svg>
  )
}

/** Thin meter bar (5px, track #EEF0F5). `percent` 0–100. */
export function Meter({ percent, color, height = 5, className }) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0))
  return (
    <div className={cn("w-full rounded-[3px] bg-meter-track", className)} style={{ height }} aria-hidden="true">
      <div className="rounded-[3px]" style={{ height, width: `${Math.max(p, p > 0 ? 2 : 0)}%`, background: color }} />
    </div>
  )
}

/** Coloured square/round marker for legends. */
export function Dot({ color, round = false, size = 8 }) {
  return <span aria-hidden="true" className={round ? "rounded-full" : "rounded-[2px]"} style={{ width: size, height: size, background: color, flex: "none" }} />
}

/** Muted line shown when a source isn't connected or has nothing stored yet. */
export function EmptyNote({ children, href, cta }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-tile border border-dashed border-line bg-surface-subtle px-3.5 py-3 text-[13px] text-text-soft">
      <span className="flex-1">{children}</span>
      {href && (
        <Link href={href} className="font-bold text-indigo hover:text-indigo-hover">
          {cta} →
        </Link>
      )}
    </div>
  )
}

/** Chart x-axis labels (12px muted, spread across). */
export function AxisLabels({ labels, className }) {
  return (
    <div className={cn("flex justify-between text-[12px] text-text-faint", className)} aria-hidden="true">
      {labels.map((l, i) => <span key={`${l}-${i}`}>{l}</span>)}
    </div>
  )
}

/** Three horizontal grid lines the reference charts sit on. */
export function GridLines({ w, ys }) {
  return ys.map((y, i) => (
    <line key={y} x1="0" y1={y} x2={w} y2={y} stroke={i === ys.length - 1 ? "#E2E4EC" : "var(--line-row)"} vectorEffect="non-scaling-stroke" />
  ))
}
