"use client"

import { useMemo } from 'react'
import { usePageHeader } from '@/components/layout/page-header-context'

/**
 * A Social Media page's title in the dashboard shell header (components/site-header.jsx), the same way
 * every dashboard page sets it: breadcrumb "Dashboard / Social Media", the page title, a one-line subtitle,
 * and optional page buttons on the right. Renders nothing itself.
 *
 * `actions` must be stable between renders (a constant element, or memoised): a new element on every
 * render would set the header again and again. Give it a component that loads its own data instead.
 *
 * @param {{ title: string, subtitle?: string, actions?: React.ReactNode }} props
 */
export function SocialPageHeader({ title, subtitle, actions }) {
  const config = useMemo(() => ({
    title,
    subtitle,
    actions,
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'Social Media', href: '/app/social-media' }],
  }), [title, subtitle, actions])
  usePageHeader(config)
  return null
}

export default SocialPageHeader
