import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'
import BusinessResultsList from './BusinessResultsList.jsx'

afterEach(cleanup)

// Shape returned by POST /app_user/business/search (googlePlacesService):
// empty strings, not null, for missing address/website/phone; no rating.
const place = (over = {}) => ({
  placeId: 'p1', name: 'WOW Infotech', address: 'College Rd, Nashik, Maharashtra 422005, India',
  city: 'Nashik', state: 'Maharashtra', country: 'India', website: 'https://www.wowinfotech.com/',
  phone: '+91 98765 43210', types: [], rankingScore: 0.8, ...over,
})

describe('BusinessResultsList', () => {
  it('shows name, address, website and phone on the best-match card', () => {
    const onSelect = vi.fn()
    render(<BusinessResultsList results={[place()]} onSelect={onSelect} onNone={vi.fn()} />)
    const card = screen.getByTestId('business-card')
    expect(within(card).getByText('Best match')).toBeInTheDocument()
    expect(within(card).getByRole('heading', { name: 'WOW Infotech' })).toBeInTheDocument()
    expect(within(card).getByText(/College Rd, Nashik/)).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'wowinfotech.com' })).toHaveAttribute('href', 'https://www.wowinfotech.com/')
    expect(within(card).getByRole('link', { name: '+91 98765 43210' })).toHaveAttribute('href', 'tel:+919876543210')
    fireEvent.click(within(card).getByRole('button', { name: 'Yes, this is my business' }))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ placeId: 'p1' }))
  })

  it('hides empty fields instead of rendering bare rows', () => {
    render(<BusinessResultsList results={[place({ address: '', city: null, state: null, country: null, phone: '', website: '' })]} onSelect={vi.fn()} />)
    const card = screen.getByTestId('business-card')
    expect(card.querySelector('.biz-card-details')).toBeNull()
    expect(within(card).queryAllByRole('link')).toHaveLength(0)
  })

  it('falls back to city/state/country when the address is empty, and shows a rating only when present', () => {
    render(<BusinessResultsList results={[place({ address: '  ', rating: 4.56, reviewCount: 1200 })]} onSelect={vi.fn()} />)
    expect(screen.getByText('Nashik, Maharashtra, India')).toBeInTheDocument()
    expect(screen.getByText(/4\.6 \(1,200 reviews\)/)).toBeInTheDocument()
  })

  it('marks only the first of several results as best match, reveals the rest, and offers None once', () => {
    const onNone = vi.fn()
    const results = Array.from({ length: 5 }, (_, i) => place({ placeId: `p${i}`, name: `Biz ${i}` }))
    render(<BusinessResultsList results={results} onSelect={vi.fn()} onNone={onNone} />)
    expect(screen.getAllByTestId('business-card')).toHaveLength(3)
    expect(screen.getAllByText('Best match')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Show 2 more results' }))
    expect(screen.getAllByTestId('business-card')).toHaveLength(5)
    const none = screen.getAllByRole('button', { name: 'None of these are my business' })
    expect(none).toHaveLength(1)
    fireEvent.click(none[0])
    expect(onNone).toHaveBeenCalledTimes(1)
  })
})
