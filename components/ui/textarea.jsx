import * as React from "react"

import { cn } from "@/lib/utils"

export const Textarea = React.forwardRef(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[80px] w-full rounded-[11px] border border-line bg-card px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground hover:border-line-hover focus-visible:outline-none focus-visible:border-indigo focus-visible:ring-[3px] focus-visible:ring-indigo/25 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"
