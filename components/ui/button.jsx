import * as React from "react"
import { cva } from "class-variance-authority";
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Buttons from the odito.ai design reference.
 *  - default  ink fill, white label          (e.g. "Add it for me", "View details")
 *  - accent   mint fill, ink label, 800      (the one primary CTA per header, "+ Add keywords")
 *  - outline  white, 1px line, ink label     (header actions: "Export PDF", "Rescan")
 *  - subtle   white, info border, indigo     ("Regenerate")
 *  - secondary / ghost / destructive / link  as before, on the reference palette
 * Sizes: lg 42px (page-header actions) · default 40px · sm 36px · xs 28px; labels 13px / 700.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-[13px] font-bold transition-[background-color,border-color,color,box-shadow] duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-indigo/40 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "bg-ink text-white hover:bg-ink-hover",
        accent: "bg-mint text-on-mint font-extrabold hover:brightness-95",
        destructive:
          "bg-poor-ink text-white hover:bg-poor focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
        outline:
          "border border-line bg-card text-foreground hover:border-line-hover hover:bg-surface-subtle",
        subtle:
          "border border-info-border bg-card text-indigo hover:bg-info-surface",
        secondary:
          "bg-track text-foreground hover:bg-nav-hover",
        ghost:
          "text-foreground hover:bg-nav-hover",
        link: "text-indigo underline-offset-4 hover:text-indigo-hover hover:underline",
      },
      size: {
        default: "h-10 px-3.5 has-[>svg]:px-3",
        xs: "h-7 gap-1 rounded-lg px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 rounded-md gap-1.5 px-3.5 has-[>svg]:px-3",
        lg: "h-[42px] px-3.5",
        icon: "size-10",
        "icon-xs": "size-7 rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9 rounded-md",
        "icon-lg": "size-[42px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props} />
  );
}

export { Button, buttonVariants }
