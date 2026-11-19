import { cn } from "@/lib/utils"

/**
 * Data-source tag from the odito.ai design reference (".src": "DataForSEO",
 * "Search Console" …): 11px / 700 on #F1F2F7, 7px radius, with a 6px
 * rounded-square dot in front.
 *
 * @param {{ children: React.ReactNode, dotColor?: string, className?: string }} props
 *   dotColor: CSS colour of the dot (default the reference cyan)
 */
export function SourceChip({ children, dotColor = "var(--accent-cyan)", className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-chip bg-track px-2 py-1 text-[11px] font-bold text-text-soft",
        className
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-[2px]" style={{ background: dotColor }} />
      {children}
    </span>
  )
}

export default SourceChip
