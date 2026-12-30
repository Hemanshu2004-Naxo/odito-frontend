"use client"

import { BrandKitSection } from './BrandKitSection'
import { SocialBusinessProfileBoundary } from './SocialBusinessProfileBoundary'
import { useSocialBusinessProfile } from '@/hooks/useSocialMediaAI'

/**
 * Settings → Brand kit tab: how the brand looks and sounds (logo, colours, fonts, voice, preview). Everything is optional.
 * Mounted only while the tab is open, so the business profile is requested only then. It reads the same
 * React Query entry as Business Profile, so saves here show up there and vice versa.
 */
export function BrandKitSettings({ projectId }) {
  const query = useSocialBusinessProfile(projectId)
  return (
    <section aria-labelledby="brand-kit-heading" data-testid="settings-brand-kit">
      <div className="mb-4">
        <h2 id="brand-kit-heading" className="text-lg font-bold tracking-tight text-foreground">Brand Kit</h2>
        <p className="mt-0.5 text-sm text-text-faint">How your brand looks and sounds. Everything here is optional.</p>
      </div>
      <SocialBusinessProfileBoundary projectId={projectId} query={query}>
        {({ resolvedProfile, editableProfile, designFonts }) => (
          <BrandKitSection key={projectId} projectId={projectId} resolvedProfile={resolvedProfile} editableProfile={editableProfile} designFonts={designFonts} />
        )}
      </SocialBusinessProfileBoundary>
    </section>
  )
}

export default BrandKitSettings
