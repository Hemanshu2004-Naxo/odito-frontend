"use client"

import { useState } from 'react'
import { Switch } from '@/components/ui/switch'
import { NOTIFICATION_SETTINGS_DEFAULTS } from '@/lib/socialMediaAIDummyData'

/** "Notifications" settings tab - per-event notification toggles. */
export function NotificationSettings() {
  const [items, setItems] = useState(NOTIFICATION_SETTINGS_DEFAULTS)

  function toggle(id) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item)))
  }

  return (
    <div className="rounded-card border border-line bg-card p-5 ">
      <h2 className="text-base font-bold text-foreground">Notifications</h2>
      <p className="mt-1 text-sm text-text-faint">Choose what Social Media AI should notify you about.</p>

      <div className="mt-4 flex flex-col divide-y divide-line-row">
        {items.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-4 py-3.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{item.label}</p>
              <p className="text-sm text-text-faint">{item.description}</p>
            </div>
            <Switch
              checked={item.enabled}
              onCheckedChange={() => toggle(item.id)}
              className="mt-0.5 shrink-0 data-[state=checked]:bg-good data-[state=unchecked]:bg-track [&>span]:bg-card"
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export default NotificationSettings
