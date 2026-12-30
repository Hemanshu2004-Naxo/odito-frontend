import { describe, it, expect, vi } from 'vitest'

// The real route's options, captured without starting NextAuth.
const captured = vi.hoisted(() => ({}))
vi.mock('next-auth', () => ({ default: (options) => { captured.options = options; return () => {} } }))
vi.mock('next-auth/providers/google', () => ({ default: (options) => options }))

import { safeAuthRedirect } from './authRedirect'
import '../app/api/auth/[...nextauth]/route.js'

const BASE = 'https://yourdomain.com'
const viaRoute = (url, baseUrl) => captured.options.callbacks.redirect({ url, baseUrl })

describe.each([['safeAuthRedirect', safeAuthRedirect], ['the NextAuth route', viaRoute]])('%s', (_name, redirect) => {
  it.each([
    ['same origin', `${BASE}/app/agent?run=1&project=2#x`, `${BASE}/app/agent?run=1&project=2#x`],
    ['same origin, default port written out', `${BASE}:443/app`, `${BASE}/app`],
    ['relative path', '/app/agent?run=1&project=2', `${BASE}/app/agent?run=1&project=2`],
  ])('allows %s', async (_label, url, expected) => {
    expect(await redirect(url, BASE)).toBe(expected)
  })

  it.each([
    '//evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    'https://yourdomain.com.evil.com',
    'https://yourdomain.com@evil.com',
    'https://evil.com',
    'http://yourdomain.com/app',
    'https://yourdomain.com:8443/app',
    'javascript:alert(1)',
    'blob:https://yourdomain.com/x',
    'app/agent',
    '',
    undefined,
  ])('falls back to baseUrl for %j', async (url) => {
    expect(await redirect(url, BASE)).toBe(BASE)
  })

  it('works on localhost with a port', async () => {
    const local = 'http://localhost:3000'
    expect(await redirect('/app', local)).toBe(`${local}/app`)
    expect(await redirect('http://localhost:30001/app', local)).toBe(local)
  })
})
