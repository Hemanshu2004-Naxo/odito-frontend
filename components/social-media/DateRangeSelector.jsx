"use client"

import { Calendar, ChevronDown } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** "Last 30 days / Sep 1 - Sep 30, 2026" date-range dropdown for the Analytics toolbar. */
export function DateRangeSelector({ options, value, onChange }) {
  const selected = options.find((o) => o.id === value) || options[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2.5 rounded-control border border-line bg-card px-3.5 py-2 text-left transition-colors hover:bg-surface-subtle"
        >
          <Calendar className="h-4 w-4 shrink-0 text-text-faint" />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">{selected.label}</span>
            <span className="block truncate text-xs text-text-faint">{selected.range}</span>
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-text-faint" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 border-line bg-card text-text-soft shadow-lg">
        {options.map((opt) => (
          <DropdownMenuItem
            key={opt.id}
            onClick={() => onChange(opt.id)}
            className={`flex flex-col items-start gap-0.5 text-sm focus:bg-indigo-surface focus:text-indigo ${
 opt.id === value ? 'bg-indigo-surface text-indigo' : ''
            }`}
          >
            <span className="font-medium">{opt.label}</span>
            <span className="text-xs text-text-faint">{opt.range}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default DateRangeSelector
