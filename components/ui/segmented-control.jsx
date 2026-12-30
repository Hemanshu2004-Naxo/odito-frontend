"use client"

import { cn } from "@/lib/utils"

/**
 * Segmented filter from the odito.ai design reference ("7 days / 28 days /
 * 90 days", "Desktop / Mobile", "Traffic / Keywords"): a #F1F2F7 track with
 * 4px padding and 12px radius holding 34px segments (9px radius, 13px / 700);
 * the selected one is white with a soft shadow.
 *
 * It filters what is on the page, so — like the reference — it is a group of
 * toggle buttons (aria-pressed), not an ARIA tablist. Use components/ui/tabs
 * when the segments switch between panels.
 *
 * @template {string} T
 * @param {Object} props
 * @param {string} props.label                         accessible name of the group
 * @param {{ value: T, label: string, icon?: React.ComponentType<{className?: string}> }[]} props.options
 * @param {T} props.value
 * @param {(value: T) => void} props.onChange
 * @param {"md" | "sm"} [props.size]  sm = the denser table toolbar (3px track, 8px segments, 12px text)
 * @param {string} [props.className]
 */
export function SegmentedControl({ label, options, value, onChange, size = "md", className }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex w-fit gap-0.5 bg-track",
        size === "md" ? "rounded-control p-1" : "rounded-[11px] p-[3px]",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value
        const Icon = opt.icon
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "flex h-[34px] items-center gap-1.5 border-0 font-bold text-foreground transition-[background-color,box-shadow] duration-200",
              "outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
              size === "md" ? "rounded-[9px] px-3 text-[13px]" : "rounded-lg px-3.5 text-[12px]",
              active ? "bg-card shadow-segment" : "bg-transparent hover:bg-card/60"
            )}
          >
            {Icon && <Icon className="size-3.5" aria-hidden="true" />}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export default SegmentedControl
