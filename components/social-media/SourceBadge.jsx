import { sourceLabel } from '@/lib/socialMedia/businessProfile'

const STYLE = {
  social_override: 'border-info-border bg-indigo-surface text-indigo',
  google_business_profile: 'border-good-border bg-good-surface text-good-ink',
  verified_business: 'border-blue-border bg-blue-surface text-blue-ink',
  seo_project: 'border-line bg-surface-subtle text-text-soft',
  website_extraction: 'border-fair-border bg-fair-surface text-fair-ink',
  unavailable: 'border-line bg-card text-text-faint',
}

/** Where a business fact came from (the backend's `source` label). */
export function SourceBadge({ source, detail = null }) {
  return (
    <span
      data-testid="source-badge"
      data-source={source}
      title={detail ? `${sourceLabel(source)} — ${detail.replace(/_/g, ' ')}` : undefined}
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${STYLE[source] || STYLE.unavailable}`}
    >
      {sourceLabel(source)}
    </span>
  )
}

export default SourceBadge
