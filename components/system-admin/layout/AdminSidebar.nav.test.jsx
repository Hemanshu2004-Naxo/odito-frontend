import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('next/navigation', () => ({ usePathname: () => '/system-admin/users' }))

import { TooltipProvider } from '@/components/ui/tooltip'
import { SidebarNav } from '@/components/sidebar/SidebarNav'
import { adminPrimaryItems, adminSidebarGroups } from '../config/admin-sidebar-config'

describe('System Admin sidebar nav', () => {
  it('renders the admin links without crashing', () => {
    render(
      <TooltipProvider>
        <SidebarNav primaryItems={adminPrimaryItems} groups={adminSidebarGroups} />
      </TooltipProvider>
    )
    expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/system-admin')
    expect(screen.getByRole('link', { name: 'Users' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull()
    expect(screen.getByRole('link', { name: 'Worker Health' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'AI Usage' }).getAttribute('href')).toBe('/system-admin/ai-usage')
  })

  it('renders collapsed without crashing', () => {
    render(
      <TooltipProvider>
        <SidebarNav primaryItems={adminPrimaryItems} groups={adminSidebarGroups} isCollapsed />
      </TooltipProvider>
    )
    expect(screen.getAllByRole('link').length).toBe(14)
  })
})
