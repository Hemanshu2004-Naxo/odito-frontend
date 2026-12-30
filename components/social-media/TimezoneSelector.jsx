"use client"

import { Globe } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

/** "Timezone" dropdown in the Confirm Schedule panel. */
export function TimezoneSelector({ options, value, onChange }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-text-soft">Timezone</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-auto w-full justify-between rounded-control border-line bg-card px-3 py-2.5 text-sm text-text-soft hover:border-line">
          <span className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-text-faint" />
            <SelectValue />
          </span>
        </SelectTrigger>
        <SelectContent className="border-line bg-card text-text-soft shadow-lg">
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} className="text-sm focus:bg-indigo-surface focus:text-indigo">
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export default TimezoneSelector
