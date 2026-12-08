import { Clock } from 'lucide-react'

const FIELD_CLASS =
  'w-full rounded-control border border-line bg-card py-2.5 pl-9 pr-3 text-sm text-foreground  transition-colors focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/20 hover:border-line disabled:cursor-not-allowed disabled:opacity-70'

/** "Time" field in the Confirm Schedule panel — a native time input ("HH:mm"), interpreted in the selected timezone. */
export function TimeSelector({ value, onChange, disabled = false }) {
  return (
    <div>
      <label htmlFor="schedule-time" className="mb-1.5 block text-sm font-medium text-text-soft">Time</label>
      <div className="relative">
        <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-faint" />
        <input id="schedule-time" type="time" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={FIELD_CLASS} />
      </div>
    </div>
  )
}

export default TimeSelector
