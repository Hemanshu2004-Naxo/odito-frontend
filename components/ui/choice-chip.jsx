"use client"

import { cn } from "@/lib/utils"

/**
 * Round filter chip from the odito.ai design reference ("All 24 · Primary 9 ·
 * Secondary 8", "New · Improved · Declined · Lost"): 34px pill, 12px / 700,
 * white with a 1px line; selected = ink fill, white label. A toggle button
 * (aria-pressed). Group several in a `role="group"` with an aria-label.
 *
 * @param {Object} props
 * @param {boolean} props.pressed
 * @param {() => void} props.onClick
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 */
export function ChoiceChip({ pressed, onClick, children, className }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-[34px] rounded-full border px-3 text-[12px] font-bold transition-colors duration-150",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40",
        pressed
          ? "border-ink bg-ink text-white"
          : "border-line bg-card text-foreground hover:border-line-hover",
        className
      )}
    >
      {children}
    </button>
  )
}

export default ChoiceChip
