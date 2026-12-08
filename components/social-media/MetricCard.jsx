import { ArrowUp } from 'lucide-react'
import { StatBox } from '@/components/ui/stat-box'

const ACCENT = { reach: 'var(--good)', engagements: 'var(--poor)', 'link-clicks': 'var(--accent-violet)', 'tracked-leads': 'var(--teal)' }

/** One KPI box in the Analytics summary row (Reach, Engagements, Link clicks, Tracked leads), as a dashboard StatBox. */
export function MetricCard({ metric }) {
  const positive = metric.change.trim().startsWith('+')
  return (
    <StatBox
      testId={`metric-${metric.id}`}
      label={metric.label}
      value={metric.value}
      icon={metric.icon}
      accent={ACCENT[metric.id] || 'var(--ink)'}
      delta={
        <span className="flex items-center gap-1.5">
          <span className={`flex items-center gap-0.5 ${positive ? 'text-good-ink' : 'text-poor-ink'}`}>
            <ArrowUp className={`h-3 w-3 ${positive ? '' : 'rotate-180'}`} aria-hidden="true" />
            {metric.change}
          </span>
          <span className="font-normal text-text-faint">{metric.supportingText}</span>
        </span>
      }
    />
  )
}

export default MetricCard
