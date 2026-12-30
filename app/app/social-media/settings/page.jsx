"use client"

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { SettingsTabs } from '@/components/social-media/SettingsTabs'
import { PublishingSettings } from '@/components/social-media/PublishingSettings'
import { TeamApprovalSettings } from '@/components/social-media/TeamApprovalSettings'
import { NotificationSettings } from '@/components/social-media/NotificationSettings'
import { BrandKitSettings } from '@/components/social-media/BrandKitSettings'
import { confirmDiscardUnsaved } from '@/hooks/useUnsavedChangesWarning'
import SocialMediaToastStack from '@/components/social-media/SocialMediaToastStack'
import { useToastQueue } from '@/hooks/useToastQueue'
import { useProject } from '@/contexts/ProjectContext'
import { useApprovalSettings, useUpdateApprovalSettings } from '@/hooks/useSocialMediaAI'
import { describeApiError } from '@/lib/socialMedia/failureMessages'
import { SETTINGS_TABS, PUBLISHING_RULES_DEFAULTS } from '@/lib/socialMediaAIDummyData'
import { SocialPageHeader } from '@/components/social-media/SocialPageHeader'

const APPROVAL_RULE_KEYS = ['contentApprovalRequired', 'separateWordingReview', 'designApprovalRequired']
const PERSISTED_RULE_KEYS = APPROVAL_RULE_KEYS

/**
 * Social Media AI - Settings: application configuration plus the Brand Kit tab. Business information, services
 * and products stay in Business Profile (a link below says so). What is real here:
 *  - the two approval switches (Content / Design approval required), saved per project by the backend
 *    approval workflow and deciding how a submitted post is routed.
 *  - the Brand kit tab (logo, identity, audience & strategy, messaging, colours, fonts), saved to the
 *    Social business profile; it fetches the profile only while that tab is open.
 * Still local previews (no backend yet): auto-publish, timezone, default platforms, team and notification
 * settings — the rules card labels them "Preview only".
 */
function SettingsContent() {
  // ?tab=brand-kit (and any other tab id) opens that tab, so other pages can link straight to the Brand kit.
  const requestedTab = useSearchParams()?.get('tab')
  const initialTab = SETTINGS_TABS.some((t) => t.id === requestedTab) ? requestedTab : 'publishing'
  const [activeTab, setActiveTab] = useState(initialTab)
  useEffect(() => { setActiveTab(initialTab) }, [initialTab])
  const [publishingRules, setPublishingRules] = useState(PUBLISHING_RULES_DEFAULTS)
  const { toasts, notify, dismiss } = useToastQueue()
  const { activeProjectId } = useProject()
  const approvalSettings = useApprovalSettings(activeProjectId)
  const updateApprovalSettings = useUpdateApprovalSettings(activeProjectId)

  // The two approval switches show (and change) the BACKEND's values; everything
  // else in `publishingRules` stays a local preview.
  const settingsReady = !!approvalSettings.data
  const effectiveRules = settingsReady
    ? { ...publishingRules, contentApprovalRequired: approvalSettings.data.contentApprovalRequired, separateWordingReview: !!approvalSettings.data.separateWordingReview, designApprovalRequired: approvalSettings.data.designApprovalRequired }
    : publishingRules
  const approvalDisabledKeys = settingsReady && !updateApprovalSettings.isPending ? [] : APPROVAL_RULE_KEYS

  function toggleRule(key) {
    if (APPROVAL_RULE_KEYS.includes(key)) {
      if (!settingsReady) return
      updateApprovalSettings.mutate({ [key]: !approvalSettings.data[key] }, {
        onSuccess: () => notify('Approval setting saved.', 'success'),
        onError: (error) => notify(describeApiError(error, 'Could not save that setting.').message, 'danger'),
      })
      return
    }
    setPublishingRules((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  function handleTimezoneChange(value) {
    setPublishingRules((prev) => ({ ...prev, timezone: value }))
  }

  function handleInvite() {
    notify('Team invitations are on the roadmap.', 'default')
  }

  return (
    <div className="flex-1 space-y-6 pb-16">
      <div>
        <SocialPageHeader title="Settings" subtitle="Configure how Odito publishes, who approves, and what you get notified about." />
      </div>

      {/* Accounts and the business profile live under Settings (their own pages keep their routes). */}
      <div className="grid gap-3 sm:grid-cols-2" data-testid="settings-sections">
        <Link href="/app/social-media/connect-accounts" className="rounded-tile border border-line bg-card p-4 transition-colors hover:border-info-border hover:bg-info-surface">
          <p className="text-sm font-semibold text-foreground">Connected accounts</p>
          <p className="mt-0.5 text-sm text-text-faint">Connect Instagram and Facebook to schedule and publish.</p>
        </Link>
        <Link href="/app/social-media/business-profile" className="rounded-tile border border-line bg-card p-4 transition-colors hover:border-info-border hover:bg-info-surface">
          <p className="text-sm font-semibold text-foreground">Business profile</p>
          <p className="mt-0.5 text-sm text-text-faint">Business details, services and products the AI writes from.</p>
        </Link>
      </div>

      {/* switching away from a tab with unsaved changes (the Brand kit) asks first */}
      <SettingsTabs tabs={SETTINGS_TABS} activeTab={activeTab} onChange={(tab) => { if (tab === activeTab || confirmDiscardUnsaved()) setActiveTab(tab) }} />

      {activeTab === 'publishing' && (
        <PublishingSettings rules={effectiveRules} onToggleRule={toggleRule} onTimezoneChange={handleTimezoneChange} persistedKeys={PERSISTED_RULE_KEYS} disabledKeys={approvalDisabledKeys} />
      )}

      {activeTab === 'team-approvals' && <TeamApprovalSettings onInvite={handleInvite} />}

      {activeTab === 'notifications' && <NotificationSettings />}

      {activeTab === 'brand-kit' && <BrandKitSettings projectId={activeProjectId} />}

      <SocialMediaToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}

// useSearchParams needs a Suspense boundary in the Next app router.
export default function SocialMediaSettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsContent />
    </Suspense>
  )
}
