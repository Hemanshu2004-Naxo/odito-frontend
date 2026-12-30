"use client"

import { SegmentedControl } from "@/components/ui/segmented-control"
import { REPORT_RANGES } from "@/lib/reporting/ranges"

/**
 * The reports' date range: inline segments on a light rounded track, the selected one raised and white. On a phone the four segments share the
 * full width. `options` narrows it to the ranges a report has (values: 7d | 30d | 90d | 12m).
 */
export default function RangeTabs({ value, onChange, options = REPORT_RANGES, label = "Date range", className }) {
  return (
    <div data-testid="report-range" className={className}>
      <SegmentedControl
        label={label}
        options={options}
        value={value}
        onChange={onChange}
        className="w-full max-w-full sm:w-fit [&>button]:flex-1 [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:px-2 sm:[&>button]:flex-none sm:[&>button]:px-3"
      />
    </div>
  )
}
