import { SourceBadge } from './SourceBadge'
import { SocialMediaImage } from './SocialMediaImage'
import { hasValue, formatDateTime, underlyingOf, businessModelLabel } from '@/lib/socialMedia/businessProfile'

/** One resolved value with its source. Rows without a value are not rendered at all. */
function Row({ label, fact, testId, render }) {
  if (!hasValue(fact)) return null
  const updated = formatDateTime(fact.lastUpdated)
  const under = underlyingOf(fact)
  return (
    <div className="flex flex-col gap-1 border-b border-line-row py-3 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4" data-testid={testId}>
      <p className="min-w-0 text-sm font-medium text-text-soft sm:w-40 sm:shrink-0">{label}</p>
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm text-foreground" data-testid={testId ? `${testId}-value` : undefined}>{render ? render(fact.value) : String(fact.value)}</p>
        {updated && <p className="mt-0.5 text-xs text-text-faint">Updated {updated}</p>}
        {under && (
          <p className="mt-0.5 text-xs text-text-faint" data-testid={testId ? `${testId}-underlying` : undefined}>
            Your value is being used instead of <span className="font-medium text-text-soft">{under.text}</span> ({under.label}).
          </p>
        )}
      </div>
      <SourceBadge source={fact.source} detail={fact.detail} />
    </div>
  )
}

const asText = (v) => (Array.isArray(v) ? v.join(', ') : String(v))

/** Something the user typed (audience, tone, brand, catalog), shown as a fact so it carries its source. */
const userFact = (value) => {
  const filled = Array.isArray(value) ? value.length > 0 : typeof value === 'string' ? value.trim().length > 0 : value !== null && value !== undefined
  return filled ? { value, source: 'social_override', lastUpdated: null } : null
}

const names = (items) => items.map((i) => i.name)

/**
 * "How Social AI sees your business" — the resolved profile Social AI reads, READ-ONLY. Only values Social AI actually
 * has are listed, each with its source; nothing is shown as "Not set". When essentials are missing, one line says which
 * and jumps to the first. The section heading is the caller's (Business Profile), so this renders no title of its own.
 */
export function ResolvedBusinessFacts({ resolvedProfile, missing = null, onJump = null }) {
  const { business, media } = resolvedProfile
  const strategy = resolvedProfile.strategy || {}
  const brand = resolvedProfile.brand || {}
  const services = resolvedProfile.services || []
  const products = resolvedProfile.products || []
  const model = business.businessModel?.value

  return (
    <div data-testid="resolved-facts">
      {missing && (
        <p className="mb-2 rounded-tile bg-fair-surface px-3 py-2 text-sm text-fair-ink" data-testid="resolved-missing">
          {missing}{' '}
          {onJump && <button type="button" onClick={onJump} className="font-semibold underline underline-offset-2">Add now</button>}
        </p>
      )}
      <div>
        {hasValue(media?.logo) && (
          <div className="flex items-center gap-4 border-b border-line-row py-3" data-testid="fact-logo">
            <SocialMediaImage src={media.logo.value} alt="Business logo" className="h-14 w-14 shrink-0 rounded-tile border border-line" />
            <p className="min-w-0 flex-1 text-sm font-medium text-text-soft">Logo</p>
            <SourceBadge source={media.logo.source} detail={media.logo.detail} />
          </div>
        )}

        <Row label="Business type" fact={business.businessModel} testId="fact-model" render={(v) => businessModelLabel(v) || String(v)} />
        <Row label="Business name" fact={business.name} testId="fact-name" />
        <Row label="Description" fact={business.description} testId="fact-description" />
        <Row label="Category" fact={business.category} testId="fact-category" />
        <Row label="Who your customers are" fact={userFact(strategy.audience?.primary)} testId="fact-audience" />
        <Row label="Tone of voice" fact={userFact(strategy.toneOfVoice?.primary)} testId="fact-tone" />
        {model !== 'product' && <Row label="Services" fact={userFact(names(services))} testId="fact-services" render={(v) => `${v.length} active: ${asText(v)}`} />}
        {model !== 'service' && <Row label="Products" fact={userFact(names(products))} testId="fact-products" render={(v) => `${v.length} active: ${asText(v)}`} />}
        <Row label="Phone" fact={business.phone} testId="fact-phone" />
        <Row label="Website" fact={business.website} testId="fact-website" />
        <Row label="Location" fact={business.location?.place} testId="fact-location" />
        <Row label="Service area" fact={business.serviceArea} testId="fact-service-area" render={asText} />
        <Row label="Opening hours" fact={business.hours?.regular} testId="fact-hours" render={(v) => (Array.isArray(v) ? `${v.length} weekly opening period${v.length === 1 ? '' : 's'} on Google` : 'Set on Google')} />
        <Row label="Rating" fact={business.rating} testId="fact-rating" render={(v) => `${v} / 5${hasValue(business.reviewCount) ? ` · ${business.reviewCount.value} reviews` : ''}`} />
        <Row label="Brand name" fact={userFact(brand.name)} testId="fact-brand-name" />
        <Row label="Brand voice" fact={userFact(brand.voice)} testId="fact-brand-voice" />
        <Row label="Tagline" fact={userFact(brand.tagline)} testId="fact-tagline" />
        <Row label="Goals" fact={userFact(strategy.goals)} testId="fact-goals" render={asText} />
        <Row label="Unique selling points" fact={userFact(strategy.uniqueSellingPoints)} testId="fact-usps" render={asText} />
        <Row label="Content pillars" fact={userFact(strategy.contentPillars)} testId="fact-pillars" render={asText} />
        <Row label="Phrases to avoid" fact={userFact(strategy.prohibitedPhrases)} testId="fact-avoid" render={asText} />
      </div>
    </div>
  )
}

export default ResolvedBusinessFacts
