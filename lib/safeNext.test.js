import { describe, it, expect } from 'vitest'
import { safeNextPath, loginPathFor, nextFromLocation } from './safeNext'

const LINK = '/app/agent?run=64b000000000000000000001&project=64b000000000000000000002'

describe('safeNextPath', () => {
  it('keeps an app page with its query', () => {
    expect(safeNextPath(LINK)).toBe(LINK)
    expect(safeNextPath('/app')).toBe('/app')
  })

  it.each([
    'https://evil.example/app/agent', '//evil.example/app/', '/\\evil.example/app/', '\\\\evil.example', 'javascript:alert(1)',
    '/app\\@evil.example', '/\t/evil.example', '/app/\n//evil.example', ' /app/agent', 'app/agent',
    '/login', '/api/auth/signout', '/application', '/app/../login', '/app/%2e%2e/login', '', null, undefined, 42, ['/app'],
    `/app/${'a'.repeat(2001)}`,
  ])('refuses %j', (value) => {
    expect(safeNextPath(value)).toBeNull()
  })
})

describe('the link survives login', () => {
  it('login address -> back to the same page', () => {
    const login = loginPathFor({ pathname: '/app/agent', search: LINK.slice('/app/agent'.length) })
    expect(login.startsWith('/login?next=')).toBe(true)
    expect(nextFromLocation({ search: login.slice('/login'.length) }, '/app/domain-overview')).toBe(LINK)
  })

  it('other pages go to plain /login; a missing or external next uses the fallback', () => {
    expect(loginPathFor({ pathname: '/onboarding', search: '' })).toBe('/login')
    expect(nextFromLocation({ search: '' }, '/app/domain-overview')).toBe('/app/domain-overview')
    expect(nextFromLocation({ search: '?next=https%3A%2F%2Fevil.example%2Fapp%2F' }, '/app/domain-overview')).toBe('/app/domain-overview')
    expect(nextFromLocation({ search: '?next=%2F%2Fevil.example' }, '/app/domain-overview')).toBe('/app/domain-overview')
  })
})
