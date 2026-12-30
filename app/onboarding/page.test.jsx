import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

// The "Add project" chat: users who already have a project get a close button back to the dashboard; a brand-new user
// (no project yet) does not, because there is no dashboard to go back to.

const mockRouter = { push: vi.fn(), replace: vi.fn() }
vi.mock('next/navigation', () => ({ useRouter: () => mockRouter }))

let mockAuth
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mockAuth }))

// The heavy page parts are not under test here.
vi.mock('@/components/landing/ParticleField', () => ({ default: () => null }))
vi.mock('@/components/landing/Hero', () => ({ default: () => null }))
vi.mock('@/components/landing/TrustBar', () => ({ default: () => null }))
vi.mock('@/components/onboarding/ARIAChat', () => ({ default: () => React.createElement('div', { 'data-testid': 'chat' }) }))

const { default: OnboardingPage } = await import('./page.jsx')

let container
let root

async function mount() {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => { root.render(React.createElement(OnboardingPage)) })
}

const closeButton = () => container.querySelector('button[aria-label="Cancel adding a project and go back to the dashboard"]')

beforeEach(() => {
  mockRouter.push.mockReset()
  mockAuth = { isAuthenticated: true, isLoading: false, hasProjects: true, checkProjectExistence: vi.fn().mockResolvedValue(true) }
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('Onboarding close button', () => {
  it('shows for a user with projects and goes back to the dashboard', async () => {
    await mount()
    expect(container.querySelector('[data-testid="chat"]')).not.toBeNull()
    const btn = closeButton()
    expect(btn).not.toBeNull()
    await act(async () => { btn.click() })
    expect(mockRouter.push).toHaveBeenCalledWith('/app/dashboard')
  })

  it('is hidden for a brand-new user with no project', async () => {
    mockAuth.hasProjects = false
    await mount()
    expect(container.querySelector('[data-testid="chat"]')).not.toBeNull()
    expect(closeButton()).toBeNull()
  })

  it('asks whether projects exist when that is not known yet, and stays hidden meanwhile', async () => {
    mockAuth.hasProjects = null
    await mount()
    expect(mockAuth.checkProjectExistence).toHaveBeenCalledTimes(1)
    expect(closeButton()).toBeNull()
  })
})
