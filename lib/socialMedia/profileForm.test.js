import { describe, it, expect } from 'vitest'
import { initialValues, shownText, buildSavePayload, isDirty, validateField, toneChoice, essentials, missingEssentialsSentence, fieldState } from './profileForm'

const f = (value, source = 'google_business_profile', extra = {}) => ({ value, source, lastUpdated: null, ...extra })
const NA = f(null, 'unavailable')
const profile = ({ business = {}, strategy = {}, services = [], products = [] } = {}) => ({
  business: {
    name: f('Acme Dental'), description: f('Family dentistry.'), category: f('Dentist'), phone: NA, website: f('https://acme.example', 'website_extraction'),
    serviceArea: NA, businessModel: NA, location: { place: f('Pune, Maharashtra, India', 'seo_project') }, ...business,
  },
  strategy: { audience: { primary: null, secondary: [] }, toneOfVoice: { primary: null, secondary: [] }, ...strategy },
  services, products,
})

describe('profileForm — prefilled is not an override', () => {
  it('the input shows the resolved value with its source; the original is the value itself', () => {
    const init = initialValues(profile())
    expect(init.businessName).toMatchObject({ text: 'Acme Dental', source: 'google_business_profile', overridden: false, original: { text: 'Acme Dental', source: 'google_business_profile' } })
    expect(init.location).toMatchObject({ text: 'Pune, Maharashtra, India', source: 'seo_project' })
    expect(init.phone).toMatchObject({ text: '', overridden: false, original: null })
  })

  it('no edits -> nothing to save; an unchanged edit -> nothing to save', () => {
    const init = initialValues(profile())
    expect(buildSavePayload(init, {}).payload).toEqual({})
    expect(isDirty(init, { businessName: ' Acme Dental ' })).toBe(false)
  })

  it('one changed field -> exactly one override', () => {
    const init = initialValues(profile())
    expect(buildSavePayload(init, { businessName: 'Acme Smiles', category: 'Dentist' }).payload).toEqual({ overrides: { businessName: 'Acme Smiles' } })
  })

  it('service area is sent as a list; location as one string', () => {
    const init = initialValues(profile())
    expect(buildSavePayload(init, { serviceArea: 'Pune, Mumbai', location: 'Baner, Pune' }).payload).toEqual({ overrides: { serviceArea: ['Pune', 'Mumbai'], location: 'Baner, Pune' } })
  })
})

describe('profileForm — reset and clear', () => {
  const withOverride = () => initialValues(profile({ business: { category: f('Cosmetic dentist', 'social_override', { underlying: { value: 'Dentist', source: 'google_business_profile' } }) } }))

  it('an override knows its original (the underlying value)', () => {
    expect(withOverride().category).toMatchObject({ text: 'Cosmetic dentist', overridden: true, original: { text: 'Dentist', source: 'google_business_profile' } })
  })

  it('Reset shows the original and sends null', () => {
    const init = withOverride()
    expect(shownText('category', init, { category: { reset: true } })).toBe('Dentist')
    expect(buildSavePayload(init, { category: { reset: true } }).payload).toEqual({ overrides: { category: null } })
  })

  it('clearing an overridden field sends null; clearing a field that is NOT overridden sends nothing', () => {
    expect(buildSavePayload(withOverride(), { category: '' }).payload).toEqual({ overrides: { category: null } })
    expect(buildSavePayload(initialValues(profile()), { category: '' }).payload).toEqual({})
  })

  it('a required field with no source value cannot be cleared', () => {
    const init = initialValues(profile({ business: { description: f('Only mine', 'social_override') } }))
    expect(init.description.original).toBeNull()
    const { payload, errors } = buildSavePayload(init, { description: '  ' })
    expect(payload).toEqual({})
    expect(errors.description).toBe('Description is required.')
    expect(validateField('description', init, { description: '' })).toBe('Description is required.')
  })

  it('a required field WITH a source value can be cleared (the source comes back)', () => {
    const init = initialValues(profile({ business: { name: f('Mine', 'social_override', { underlying: { value: 'Acme Dental', source: 'google_business_profile' } }) } }))
    expect(buildSavePayload(init, { businessName: '' })).toEqual({ payload: { overrides: { businessName: null } }, errors: {} })
  })

  it('partial save: valid fields go out, the invalid one is reported', () => {
    const init = initialValues(profile({ business: { description: f('Only mine', 'social_override') } }))
    const { payload, errors } = buildSavePayload(init, { description: '', businessName: 'New', phone: 'x'.repeat(41) })
    expect(payload).toEqual({ overrides: { businessName: 'New' } })
    expect(Object.keys(errors).sort()).toEqual(['description', 'phone'])
  })
})

describe('profileForm — audience and tone are the stored primaries', () => {
  it('read from strategy.audience.primary / toneOfVoice.primary and written back to the same fields', () => {
    const init = initialValues(profile({ strategy: { audience: { primary: 'Families' }, toneOfVoice: { primary: 'Friendly' } } }))
    expect(init.audience.text).toBe('Families')
    expect(buildSavePayload(init, { audience: 'Busy parents', tone: 'Bold' }).payload).toEqual({ audience: { primary: 'Busy parents' }, toneOfVoice: { primary: 'Bold' } })
    expect(buildSavePayload(init, { audience: '' }).payload).toEqual({ audience: { primary: null } })
    expect(validateField('audience', init, { audience: '' })).toBe('Add who your customers are.')
  })

  it('toneChoice: one of the options selects it (any case); anything else is Custom', () => {
    expect(toneChoice('friendly')).toEqual({ choice: 'Friendly', custom: '' })
    expect(toneChoice('warm and calm')).toEqual({ choice: 'custom', custom: 'warm and calm' })
    expect(toneChoice('')).toEqual({ choice: '', custom: '' })
  })
})

describe('profileForm — essentials', () => {
  it('six essentials; the offering counts only for the chosen type', () => {
    const p = profile({ business: { businessModel: f('service', 'social_override') }, products: [{ id: 'p' }] })
    const list = essentials(p)
    expect(list.map((e) => e.key)).toEqual(['type', 'name', 'description', 'audience', 'tone', 'offering'])
    expect(list.filter((e) => e.done).length).toBe(3)
    expect(missingEssentialsSentence(list)).toBe('Add your audience, tone and first service to improve your posts.')
    expect(missingEssentialsSentence(essentials(profile({
      business: { businessModel: f('service', 'social_override') }, services: [{ id: 's' }], strategy: { audience: { primary: 'a' }, toneOfVoice: { primary: 'b' } },
    })))).toBeNull()
  })

  it('fieldState of a missing fact is empty and unavailable', () => {
    expect(fieldState('phone', profile().business)).toMatchObject({ text: '', source: 'unavailable', original: null })
  })
})
