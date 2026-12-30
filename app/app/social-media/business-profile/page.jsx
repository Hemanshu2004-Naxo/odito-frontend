"use client"

import { BusinessProfileScreen } from '@/components/social-media/BusinessProfileScreen'
import { SocialPageHeader } from '@/components/social-media/SocialPageHeader'

/**
 * Social Media AI - Business Profile: the single place to tell Odito about the business and brand (business type,
 * business information, Brand Kit, services or products). Connections live in Connect Accounts, application
 * configuration in Settings; nothing here is duplicated there.
 */
export default function BusinessProfilePage() {
  return (
    <div className="flex-1 space-y-6 pb-16">
      <SocialPageHeader title="Business Profile" subtitle="Tell Odito about your business and brand. Social AI builds your strategy and content from this." />
      <BusinessProfileScreen />
    </div>
  )
}
