import * as React from "react"
import { cva } from "class-variance-authority";
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Pills from the odito.ai design reference: 11px / 700, 3px 8px, fully round.
 * success / warning / critical follow the score states (good >= 70, fair 50-69,
 * poor < 50); info = indigo; new = mint "New"; neutral = grey "Your site".
 */
const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border border-transparent px-2 py-[3px] text-[11px] leading-[1.35] font-bold w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:ring-indigo/40 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden",
  {
    variants: {
      variant: {
        default: "bg-ink text-white [a&]:hover:bg-ink-hover",
        secondary:
          "bg-track text-text-soft [a&]:hover:bg-nav-hover",
        destructive:
          "bg-poor-ink text-white [a&]:hover:bg-poor",
        outline:
          "border-line text-foreground [a&]:hover:bg-nav-hover",
        ghost: "[a&]:hover:bg-nav-hover",
        link: "text-indigo underline-offset-4 [a&]:hover:underline",
        success: "bg-good-surface text-good-ink",
        warning: "bg-fair-surface text-fair-ink",
        critical: "bg-poor-surface text-poor-ink",
        info: "bg-indigo-surface text-indigo",
        new: "bg-mint text-on-mint text-[10px] font-extrabold px-[7px] py-0.5",
        neutral: "bg-meter-track text-text-soft",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props} />
  );
}

export { Badge, badgeVariants }
