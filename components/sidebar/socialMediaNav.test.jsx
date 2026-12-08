import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, within } from '@testing-library/react'

// Only site-header's pure getDefaultPageHeader is used; its UI dependencies are stubbed (they pull in the API client).
vi.mock('@/hooks/useExportPDF', () => ({ useExportPDF: () => ({}) }))
vi.mock('@/contexts/ProjectContext', () => ({ useProject: () => ({}) }))
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({}) }))
vi.mock('@/components/dashboard/CreditLimitDialog', () => ({ CreditLimitDialog: () => null }))
vi.mock('@/lib/subscription', () => ({ getRemainingCredits: () => 0, getRemainingPages: () => 0 }))
vi.mock('@/components/theme-toggle', () => ({ ThemeToggle: () => null }))
let pathname = '/app/social-media'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))
vi.mock('next/link', async () => (await import('@/test-utils/socialMediaAI')).nextLinkMock())

import { sidebarSections, getSidebarGroups } from './sidebar-config'
import { currentLinkHref } from './active-route'
import { SidebarSection } from './SidebarSection'
import { SidebarNav } from './SidebarNav'
import { getDefaultPageHeader } from '@/components/site-header'

/** Social Media AI lives in the dashboard sidebar as its own group (2026-12-07), with the module's six destinations. */
const social = sidebarSections.find((s) => s.id === 'social-media')
const links = () => within(screen.getByRole('navigation', { name: 'Social Media' })).getAllByRole('link')
const current = () => links().filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent)

describe('Social Media in the dashboard sidebar', () => {
  it('is a visible group after SEO, with the six destinations in order', () => {
    expect(social.hidden).toBeFalsy()
    expect(getSidebarGroups().map((g) => g.label)).toEqual(['SEO', 'Social Media', 'Report', 'History'])
    expect(social.items.map((i) => [i.label, i.href])).toEqual([
      ['Overview', '/app/social-media'],
      ['Strategy', '/app/social-media/ai-strategy'],
      ['Calendar', '/app/social-media/content-calendar'],
      ['Review', '/app/social-media/content-approvals'],
      ['Publishing', '/app/social-media/scheduled-posts'],
      ['Settings', '/app/social-media/settings'],
    ])
  })

  it('older pages keep their routes and light up the destination they belong to', () => {
    const at = (p) => social.items.find((i) => i.href === currentLinkHref(p, social.items))?.label
    expect(at('/app/social-media')).toBe('Overview')
    expect(at('/app/social-media/analytics')).toBe('Overview')
    expect(at('/app/social-media/creative-studio')).toBe('Calendar')
    expect(at('/app/social-media/connect-accounts')).toBe('Settings')
    expect(at('/app/social-media/business-profile')).toBe('Settings')
    expect(at('/app/social-media/content-approvals')).toBe('Review')
    expect(at('/app/social-media/scheduled-posts')).toBe('Publishing')
  })

  it('exactly ONE link is current on every Social page (Overview is not lit on its sub-pages)', () => {
    const group = getSidebarGroups().find((g) => g.id === 'social-media')
    for (const [path, label] of [
      ['/app/social-media', 'Overview'], ['/app/social-media/ai-strategy', 'Strategy'], ['/app/social-media/content-calendar', 'Calendar'],
      ['/app/social-media/creative-studio', 'Calendar'], ['/app/social-media/business-profile', 'Settings'],
    ]) {
      pathname = path
      const { unmount } = render(<SidebarSection section={group.sections[0]} />)
      expect(current(), path).toEqual([label])
      unmount()
    }
  })

  it('on a Social page the SEO group starts collapsed and Social Media open, so the current link is in view', () => {
    pathname = '/app/social-media/content-calendar'
    const { unmount } = render(<SidebarNav groups={getSidebarGroups()} />)
    const toggle = (label) => screen.getByRole('button', { name: new RegExp(`^${label}`) })
    expect(toggle('SEO')).toHaveAttribute('aria-expanded', 'false')
    expect(toggle('Social Media')).toHaveAttribute('aria-expanded', 'true')
    unmount()
    pathname = '/app/dashboard' // a page in no group: every group starts open, as before
    render(<SidebarNav groups={getSidebarGroups()} />)
    expect(toggle('SEO')).toHaveAttribute('aria-expanded', 'true')
  })

  it('the shell header gets "Dashboard / Social Media" and the page title', () => {
    expect(getDefaultPageHeader('/app/social-media/ai-strategy')).toEqual({
      title: 'AI Strategy',
      breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'Social Media', href: '/app/social-media' }],
    })
    expect(getDefaultPageHeader('/app/social-media/creative-studio').title).toBe('Creative Studio')
    expect(getDefaultPageHeader('/app/social-media').title).toBe('Overview')
  })
})
