import { describe, it, expect } from 'vitest'
import { applyAnswerText, nextReveal, tidyPartialMarkdown } from './liveAnswer'

describe('applyAnswerText', () => {
  it('adds pieces in order and starts again on a new turn or a retry', () => {
    let a = applyAnswerText(undefined, { turn: 1, offset: 0, text: 'Hi ' })
    a = applyAnswerText(a, { turn: 1, offset: 3, text: 'there' })
    expect(a.text).toBe('Hi there')
    expect(applyAnswerText(a, { turn: 1, offset: 0, text: '' }).text).toBe('')
    expect(applyAnswerText(a, { turn: 2, offset: 0, text: 'New' })).toEqual({ turn: 2, text: 'New', note: false })
  })
  it('opened in the middle: waits for the whole text, then follows', () => {
    const missed = applyAnswerText(undefined, { turn: 1, offset: 40, text: 'tail' })
    expect(missed).toBe(undefined)
    expect(applyAnswerText(missed, { turn: 1, offset: 0, text: 'whole text' }).text).toBe('whole text')
  })
  it('ignores an older turn and a malformed event', () => {
    const a = { turn: 2, text: 'x', note: false }
    expect(applyAnswerText(a, { turn: 1, offset: 0, text: 'old' })).toBe(a)
    expect(applyAnswerText(a, { turn: 2, offset: 0 })).toBe(a)
    expect(applyAnswerText(a)).toBe(a)
  })
})

describe('nextReveal', () => {
  it('shows whole words, catches up faster when far behind, and always reaches the full text', () => {
    expect(nextReveal('', 'Hello there you')).toBe('Hello')
    const long = Array.from({ length: 300 }, (_, i) => `w${i}`).join(' ')
    expect(nextReveal('', long).split(' ').length).toBe(30)
    let s = ''; let n = 0
    while (s !== long && n < 200) { s = nextReveal(s, long); n += 1 }
    expect(s).toBe(long)
  })
  it('a changed text goes on from the part both share', () => {
    expect(nextReveal('I am the agent', 'I am your agent')).toBe('I am your')
    expect(nextReveal('Old text', 'Old')).toBe('Old')
  })
})

describe('tidyPartialMarkdown', () => {
  it('closes open bold and code, and holds back bare markers', () => {
    expect(tidyPartialMarkdown('This is **very imp')).toBe('This is **very imp**')
    expect(tidyPartialMarkdown('This is **')).toBe('This is ')
    expect(tidyPartialMarkdown('Use `rel')).toBe('Use `rel`')
    expect(tidyPartialMarkdown('Intro\n-')).toBe('Intro')
    expect(tidyPartialMarkdown('Intro\n| a | b')).toBe('Intro')
    expect(tidyPartialMarkdown('Done **well** now')).toBe('Done **well** now')
  })
})
