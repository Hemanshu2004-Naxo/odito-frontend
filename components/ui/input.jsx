import * as React from "react"

import { cn } from "@/lib/utils"

function Input({
  className,
  type,
  ...props
}) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // Design reference: 40px tall, 11px radius, 1px line, white, 13px ink text.
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground border-line h-10 w-full min-w-0 rounded-[11px] border bg-card px-3 py-1 text-[13px] text-foreground transition-[color,box-shadow,border-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "hover:border-line-hover focus-visible:border-indigo focus-visible:ring-indigo/25 focus-visible:ring-[3px]",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        className
      )}
      {...props} />
  );
}

export { Input }
