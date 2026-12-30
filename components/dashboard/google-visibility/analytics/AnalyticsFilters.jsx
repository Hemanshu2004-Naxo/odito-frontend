"use client"

import { SegmentedControl } from '@/components/ui/segmented-control'
import { RANGE_OPTIONS } from './analyticsView'

/**
 * Page-level date range selector. One control drives every card below it (boxes, tables, trends) rather than each card owning its own
 * range picker. Refresh lives in the header ("Refresh data"). Purely presentational: range/onRangeChange are caller-supplied.
 */
export default function AnalyticsFilters({ range, onRangeChange }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      <SegmentedControl label="Date range" options={RANGE_OPTIONS} value={range} onChange={onRangeChange} />
    </div>
  )
}
