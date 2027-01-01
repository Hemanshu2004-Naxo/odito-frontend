import { describe, it, expect } from 'vitest'
import { chatSlug, chatQuery, chatIdFrom } from './chatAddress'

const at = (q) => new URLSearchParams(q)
describe('chat address', () => {
  it('uses the first words of the title, and "chat" when there are none to use', () => {
    expect(chatSlug('Find my most important open SEO issues and tell me exactly how to fix each one.')).toBe('find-my-most-important-open-seo-issues-and-tell')
    expect(chatSlug("What's my café's rank?")).toBe('whats-my-cafes-rank')
    expect(chatSlug('मेरी साइट')).toBe('chat')
    expect(chatSlug('x'.repeat(90)).length).toBe(48)
  })
  it('a shared or reloaded address gives the key; a chat opened in this tab gives its full id', () => {
    expect(chatIdFrom(at('chat=hi-there-aabbcc'))).toBe('aabbcc')
    const q = chatQuery('6b376e12b5be65e9a52b7873', 'Hi there')
    expect(q).toBe('?chat=hi-there-2b7873')
    expect(chatIdFrom(at(q))).toBe('6b376e12b5be65e9a52b7873')
  })
  it('old links still open; no chat = home', () => {
    expect(chatIdFrom(at('run=6b376e12b5be65e9a52b7873'))).toBe('6b376e12b5be65e9a52b7873')
    expect(chatIdFrom(at(''))).toBe(null)
  })
})
