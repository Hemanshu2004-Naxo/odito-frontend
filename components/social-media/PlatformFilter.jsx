"use client"

import { CALENDAR_PLATFORM_META } from '@/lib/socialMediaAIDummyData'

/** Toggleable platform chip row (Facebook / Instagram) for the calendar toolbar. */
export function PlatformFilter({ platforms, activePlatforms, onToggle }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {platforms.map((platform) => {
        const meta = CALENDAR_PLATFORM_META[platform.id]
        const Icon = meta.icon
        const active = activePlatforms.has(platform.id)
        return (
          <button
            key={platform.id}
            type="button"
            onClick={() => onToggle(platform.id)}
            aria-pressed={active}
            className={`flex items-center gap-2 rounded-control border px-3 py-2 text-sm font-medium transition-colors ${
 active
                ? 'border-line bg-card text-foreground '
                : 'border-line-row bg-surface-subtle text-text-faint hover:text-text-faint'
            }`}
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded-full ${active ? meta.badgeClass : 'bg-track text-text-faint'}`}>
              <Icon className="h-3 w-3" />
            </span>
            {meta.label}
          </button>
        )
      })}
    </div>
  )
}

export default PlatformFilter
