import { describe, it, expect } from 'vitest'
import { brandTextOf } from '@/test-utils/socialMediaAI'
import {
  brandKitInitial, brandKitPayload, isDirty, unsavedMerges, fieldError, previouslySaved, moveRequest, removeRequest, strategySuggestions,
} from './brandKitForm'

const editable = (over = {}) => {
  const e = {
    audience: { primary: 'Families', secondary: [] }, toneOfVoice: { primary: 'Warm', secondary: ['Calm'] },
    uniqueSellingPoints: ['Open late'], additionalInstructions: 'No emojis', prohibitedPhrases: ['cheapest'],
    brand: {
      primaryColor: '#112233', secondaryColor: null, accentColor: null, fontHeading: 'Inter', fontBody: null, tagline: 'Smile more',
      name: null, description: null, voice: 'Friendly', personality: ['calm'], keyMessages: ['Open late', 'Gentle care'], preferredWords: ['gentle'],
      additionalInstructions: null, voiceNotes: null, whyChooseUs: null, aiNotes: null,
    },
    ...over,
  }
  e.brand = { ...e.brand, ...(over.brand || {}) }
  return { ...e, brandText: brandTextOf(e) }
}

describe('brandKitForm — merged fields start from the old values', () => {
  it('a never-saved merged field shows the old values combined, without duplicates', () => {
    const init = brandKitInitial(editable())
    expect(init.voiceNotes).toBe('Friendly\nCalm')
    expect(init.whyChooseUs).toBe('Open late\nGentle care')
    expect(init.aiNotes).toBe('No emojis\nPreferred words: gentle')
    expect(unsavedMerges(editable())).toEqual(['voiceNotes', 'whyChooseUs', 'aiNotes'])
  })

  it('a saved merged field (even empty) shows only its own value', () => {
    const init = brandKitInitial(editable({ brand: { whyChooseUs: '' } }))
    expect(init.whyChooseUs).toBe('')
    expect(unsavedMerges(editable({ brand: { whyChooseUs: '' } }))).not.toContain('whyChooseUs')
  })
})

describe('brandKitForm — Save sends only what changed', () => {
  const init = brandKitInitial(editable())

  it('nothing touched -> nothing sent; the old merged values keep working untouched', () => {
    expect(brandKitPayload(init, {}).payload).toEqual({})
    expect(isDirty(init, { whyChooseUs: 'Open late\nGentle care' })).toBe(false)
  })

  it('an edited merged field is sent as the new value; a cleared one is sent as "" so it stays cleared', () => {
    expect(brandKitPayload(init, { whyChooseUs: 'Open late' }).payload).toEqual({ brand: { whyChooseUs: 'Open late' } })
    expect(brandKitPayload(init, { voiceNotes: '   ' }).payload).toEqual({ brand: { voiceNotes: '' } })
  })

  it('colours are validated and upper-cased; a cleared colour is null; fonts and tagline go as typed', () => {
    expect(fieldError('accentColor', '#12')).toBe('Use a hex colour like #1A2B3C.')
    expect(fieldError('accentColor', '#abc')).toBeNull()
    expect(brandKitPayload(init, { accentColor: '#aa00ff', primaryColor: '', fontBody: 'Inter', tagline: 'Smile' }).payload)
      .toEqual({ brand: { accentColor: '#AA00FF', primaryColor: null, fontBody: 'Inter', tagline: 'Smile' } })
  })

  it('phrases to avoid go as a list, only when the list changed', () => {
    expect(brandKitPayload(init, { prohibitedPhrases: 'cheapest\n' }).payload).toEqual({})
    expect(brandKitPayload(init, { prohibitedPhrases: 'cheapest\nbest ever' }).payload).toEqual({ prohibitedPhrases: ['cheapest', 'best ever'] })
  })

  it('partial save: a field with an error is left out, the rest is sent; long merged text is allowed up to the server limit', () => {
    const { payload, errors } = brandKitPayload(init, { primaryColor: 'red', tagline: 'New' })
    expect(payload).toEqual({ brand: { tagline: 'New' } })
    expect(errors).toEqual({ primaryColor: 'Use a hex colour like #1A2B3C.' })
    expect(fieldError('whyChooseUs', 'x'.repeat(6000))).toBeNull()
    expect(fieldError('whyChooseUs', 'x'.repeat(6001))).toMatch(/6000/)
  })
})

describe('brandKitForm — previously saved values', () => {
  const e = editable({ brand: { name: 'Acme Smiles', description: 'Kind dentistry.' }, audience: { primary: 'Families', secondary: ['Retirees', 'Students'] } })

  it('lists the saved brand name, brand description and other audiences (and nothing when empty)', () => {
    expect(previouslySaved(e).map((i) => [i.key, i.value])).toEqual([['brandName', 'Acme Smiles'], ['brandDescription', 'Kind dentistry.'], ['otherAudiences', 'Retirees; Students']])
    expect(previouslySaved(editable())).toEqual([])
  })

  it('move: to the Business Profile field, clearing the old one; says what it would replace', () => {
    const [name, description, others] = previouslySaved(e)
    expect(moveRequest(name, e, { businessName: 'Acme Dental' })).toEqual({ body: { overrides: { businessName: 'Acme Smiles' }, brand: { name: null } }, replaces: 'Acme Dental' })
    expect(moveRequest(name, e, { businessName: 'Acme Smiles' }).replaces).toBeNull()
    expect(moveRequest(description, e, {}).body).toEqual({ overrides: { description: 'Kind dentistry.' }, brand: { description: null } })
    expect(moveRequest(others, e)).toEqual({ body: { audience: { primary: 'Families; Retirees; Students', secondary: null } }, replaces: 'Families', combined: 'Families; Retirees; Students' })
  })

  it('move refuses when the audience would not fit; remove clears only that value', () => {
    const big = editable({ audience: { primary: 'x'.repeat(490), secondary: ['Retirees and more'] } })
    expect(moveRequest(previouslySaved(big)[0], big).error).toMatch(/500 characters/)
    expect(removeRequest({ key: 'brandName' })).toEqual({ brand: { name: null } })
    expect(removeRequest({ key: 'otherAudiences' })).toEqual({ audience: { secondary: null } })
  })
})

describe('brandKitForm — strategy suggestions', () => {
  it('offers the generated goals and pillar names the user has not added yet', () => {
    const strategy = { goals: [{ goal: 'More bookings' }, { goal: 'More reviews' }], contentPillars: [{ name: 'Tips' }, { name: 'Team' }] }
    expect(strategySuggestions(strategy, { goals: 'more bookings', contentPillars: '' })).toEqual({ goals: ['More reviews'], contentPillars: ['Tips', 'Team'] })
    expect(strategySuggestions(null)).toEqual({ goals: [], contentPillars: [] })
  })
})
