import React from 'react'
import { describe, it, expect } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, within } from '@testing-library/react'
import { withPageHeader } from '@/test-utils/pageHeader'
import AnalyticsPage from './page'

describe('Social Analytics — dashboard look', () => {
  it('says "Sample data" in the dashboard header and shows the four key numbers as dashboard stat boxes', () => {
    render(withPageHeader(<AnalyticsPage />))
    const header = screen.getByTestId('page-header')
    expect(within(header).getByRole('heading', { level: 1 })).toHaveTextContent('Analytics')
    expect(within(header).getByTestId('analytics-sample-chip')).toHaveTextContent('Sample data')

    const grid = screen.getByRole('group', { name: 'Analytics key numbers' })
    for (const id of ['reach', 'engagements', 'link-clicks', 'tracked-leads']) {
      expect(within(grid).getByTestId(`metric-${id}`)).toBeInTheDocument()
    }
    expect(within(grid).getByTestId('metric-reach')).toHaveTextContent('vs previous 30 days')
  })
})
