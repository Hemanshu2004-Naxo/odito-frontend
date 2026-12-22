import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthGuard, PublicGuard } from './AuthGuard'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

// An approval link opened while signed out must come back after signing in.
const router = { push: vi.fn(), replace: vi.fn() }
let auth
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }))

const LINK = '/app/agent?run=64b000000000000000000001&project=64b000000000000000000002'
const signedIn = (extra = {}) => ({ isAuthenticated: true, isLoading: false, isInitialized: true, hasProjects: true, user: { roleId: 5, isEmailVerified: true }, checkProjectExistence: vi.fn(async () => true), ...extra })

let container
let root
async function show(Guard, at) {
  window.history.replaceState({}, '', at)
  container = document.createElement('div')
  root = createRoot(container)
  await act(async () => { root.render(<Guard><p>page</p></Guard>) })
}

beforeEach(() => { vi.clearAllMocks() })
afterEach(() => { act(() => root.unmount()); window.history.replaceState({}, '', '/') })

describe('login keeps the page the visitor asked for', () => {
  it('signed out on the review link: to login with the link', async () => {
    auth = { ...signedIn(), isAuthenticated: false, user: null }
    await show(AuthGuard, LINK)
    expect(router.push).toHaveBeenCalledWith(`/login?next=${encodeURIComponent(LINK)}`)
  })

  it('signed in on /login?next=: to the link', async () => {
    auth = signedIn()
    await show(PublicGuard, `/login?next=${encodeURIComponent(LINK)}`)
    expect(router.push).toHaveBeenCalledWith(LINK)
  })

  it('an external next is ignored', async () => {
    auth = signedIn()
    await show(PublicGuard, `/login?next=${encodeURIComponent('https://evil.example/app/agent')}`)
    expect(router.push).toHaveBeenCalledWith('/app/domain-overview')
  })

  it('no projects yet: onboarding, whatever next says', async () => {
    auth = signedIn({ checkProjectExistence: vi.fn(async () => false) })
    await show(PublicGuard, `/login?next=${encodeURIComponent(LINK)}`)
    expect(router.push).toHaveBeenCalledWith('/onboarding')
  })
})
