import { describe, it, expect } from 'vitest'
import { scheduleAccountFor } from './accountViewModel'

const accounts = { instagram: { connected: true, socialAccountId: 'ig-1' }, facebook: { connected: false, socialAccountId: null } }

describe('scheduleAccountFor', () => {
  it('a post without an account gets the connected account of its platform', () => {
    expect(scheduleAccountFor({ platform: 'instagram', socialAccountId: null }, accounts)).toBe('ig-1')
  })
  it('a post that already has an account keeps it (nothing is sent)', () => {
    expect(scheduleAccountFor({ platform: 'instagram', socialAccountId: 'ig-old' }, accounts)).toBeNull()
  })
  it('no connected account for the platform: nothing is sent (the server explains)', () => {
    expect(scheduleAccountFor({ platform: 'facebook', socialAccountId: null }, accounts)).toBeNull()
    expect(scheduleAccountFor({ platform: 'instagram', socialAccountId: null }, {})).toBeNull()
    expect(scheduleAccountFor(null, accounts)).toBeNull()
  })
})
