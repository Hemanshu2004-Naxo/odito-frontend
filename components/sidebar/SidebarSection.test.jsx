import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { sidebarSections, getSidebarGroups } from './sidebar-config'

let mockPathname = '/app/domain-overview'
vi.mock('next/navigation', () => ({ usePathname: () => mockPathname }))
vi.mock('next/link', () => ({ default: ({ href, children, ...p }) => <a href={href} {...p}>{children}</a> }))

import { SidebarSection } from './SidebarSection'
import { SidebarNavGroup } from './SidebarNavGroup'

const section = (id) => sidebarSections.find((s) => s.id === id)

describe('SidebarSection', () => {
  beforeEach(() => { mockPathname = '/app/domain-overview' })

  it('renders its links under the group label, in a landmark named after it', () => {
    render(<SidebarSection section={section('domain-overview')} />)
    expect(screen.getByRole('navigation', { name: 'Rankings & traffic' })).toBeInTheDocument()
    expect(screen.getByText('Rankings & traffic')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Domain overview' })
    expect(link).toHaveAttribute('href', '/app/domain-overview')
    expect(link).toHaveAttribute('aria-current', 'page')
  })

  it('is not marked current on another route', () => {
    mockPathname = '/app/dashboard'
    render(<SidebarSection section={section('domain-overview')} />)
    expect(screen.getByRole('link', { name: 'Domain overview' })).not.toHaveAttribute('aria-current')
  })

  it('Off-page shows the New pill', () => {
    render(<SidebarSection section={section('off-page')} />)
    expect(screen.getByText('New')).toBeInTheDocument()
  })

  it('children are listed (indented) under their parent; only the deepest match is current', () => {
    mockPathname = '/app/google-visibility/business-profile/reviews'
    render(<SidebarSection section={section('google-data')} />)
    const names = screen.getAllByRole('link').map((a) => a.textContent)
    expect(names).toEqual(['Search Console', 'Analytics', 'Business Profile', 'Reviews', 'Posts'])
    expect(screen.getByRole('link', { name: 'Reviews' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Business Profile' })).not.toHaveAttribute('aria-current')
  })

  it('a detail route keeps its listed page current (AI Visibility › Questions › a set)', () => {
    mockPathname = '/app/google-ai-overview/questions/abc123'
    render(<SidebarSection section={section('ai-search')} />)
    expect(screen.getByRole('link', { name: 'Questions' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'AI Visibility' })).not.toHaveAttribute('aria-current')
  })
})

describe('SidebarNavGroup (SEO)', () => {
  const seo = getSidebarGroups().find((g) => g.id === 'seo')

  it('is open by default and toggles closed', () => {
    render(<SidebarNavGroup group={seo} />)
    const toggle = screen.getByRole('button', { name: 'SEO' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Site audit')).toBeInTheDocument()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('holds all five groups', () => {
    render(<SidebarNavGroup group={seo} />)
    for (const name of ['Site audit', 'Rankings & traffic', 'Off-page', 'AI search', 'Google data']) {
      expect(screen.getByRole('navigation', { name })).toBeInTheDocument()
    }
  })
})
