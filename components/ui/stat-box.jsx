"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * The key-number box from the odito.ai design reference ("Key highlights",
 * "Key numbers" rows): white, 2px line, 18px radius, 16px padding, a 5px
 * accent bar down the left edge.
 *
 *   [label 13/700]                 [icon tile | tag | →]
 *   [value 32/800]  [unit 13/700]
 *   [delta 12/700, tone colour]
 *   [sub 12, muted]
 *
 * Interactive when given `href` (a link, shows → unless a tag/icon is set)
 * or `onClick` (a toggle button; `pressed` borders it in the accent colour).
 * Lay boxes out with `StatGrid`.
 *
 * @param {Object} props
 * @param {string} props.label
 * @param {React.ReactNode} props.value
 * @param {string} [props.unit]          e.g. "/mo", "/1000"
 * @param {React.ReactNode} [props.delta] e.g. "↓ 55.8% vs Sep"
 * @param {string} [props.deltaClassName] colour for the delta (see lib/score-tone changeTextClass)
 * @param {React.ReactNode} [props.sub]
 * @param {string} [props.accent]        CSS colour of the left bar / icon tile (default ink)
 * @param {string} [props.valueClassName] e.g. "text-poor-ink" for a bad number
 * @param {React.ComponentType<{className?: string, strokeWidth?: number}>} [props.icon] lucide icon in a 28px tile
 * @param {string} [props.tag]           small white-on-accent pill top right
 * @param {string} [props.tagColor]      CSS colour of the tag (default ink)
 * @param {string} [props.href]
 * @param {() => void} [props.onClick]
 * @param {boolean} [props.pressed]
 * @param {string} [props.className]
 * @param {string} [props.testId]     data-testid on the box itself (the link / button / div)
 * @param {string} [props.ariaLabel]  accessible name when the visible text alone is not enough
 */
export function StatBox({
  label,
  value,
  unit,
  delta,
  deltaClassName = "text-text-soft",
  sub,
  accent = "var(--ink)",
  valueClassName,
  icon: Icon,
  tag,
  tagColor = "var(--ink)",
  href,
  onClick,
  pressed = false,
  className,
  testId,
  ariaLabel,
}) {
  const interactive = Boolean(href || onClick)
  const showArrow = Boolean(href) && !tag && !Icon

  const body = (
    <>
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[5px]" style={{ background: accent }} />
      <span className="flex w-full items-center justify-between gap-2">
        <span className="text-[13px] leading-[1.3] font-bold text-text-soft">{label}</span>
        {Icon && (
          <span
            aria-hidden="true"
            className="flex size-7 flex-none items-center justify-center rounded-[9px] text-white"
            style={{ background: accent }}
          >
            <Icon className="size-3.5" strokeWidth={2.2} />
          </span>
        )}
        {tag && (
          <span className="rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white" style={{ background: tagColor }}>
            {tag}
          </span>
        )}
        {showArrow && (
          <span aria-hidden="true" className="text-[14px] font-bold text-indigo">→</span>
        )}
      </span>
      <span className="flex items-baseline gap-1">
        <span className={cn("text-[32px] leading-none font-extrabold tracking-[-0.03em] tabular-nums", valueClassName)}>
          {value}
        </span>
        {unit && <span className="text-[13px] font-bold text-text-faint">{unit}</span>}
      </span>
      {delta && <span className={cn("text-[12px] font-bold", deltaClassName)}>{delta}</span>}
      {sub && <span className="text-[12px] text-text-faint">{sub}</span>}
    </>
  )

  const classes = cn(
    "relative flex flex-col gap-2 overflow-hidden rounded-stat border-2 border-line bg-card p-4 text-left text-foreground",
    interactive &&
      "transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-stat-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
    className
  )

  if (href) {
    return (
      <Link href={href} className={classes} data-testid={testId} aria-label={ariaLabel}>
        {body}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={pressed}
        aria-label={ariaLabel}
        data-testid={testId}
        className={classes}
        style={pressed ? { borderColor: accent } : undefined}
      >
        {body}
      </button>
    )
  }
  return <div className={classes} data-testid={testId} aria-label={ariaLabel}>{body}</div>
}

/**
 * Responsive row of StatBoxes: `repeat(auto-fit, minmax(min(<min>, 100%), 1fr))`, 12px gap.
 * The reference uses 150px on sub-pages and 130px for Dashboard's six highlights.
 *
 * @param {{ children: React.ReactNode, min?: number, label?: string, className?: string, testId?: string }} props
 */
export function StatGrid({ children, min = 150, label = "Key numbers", className, testId }) {
  return (
    <div
      data-testid={testId}
      role="group"
      aria-label={label}
      className={cn("grid gap-3", className)}
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))` }}
    >
      {children}
    </div>
  )
}

export default StatBox
