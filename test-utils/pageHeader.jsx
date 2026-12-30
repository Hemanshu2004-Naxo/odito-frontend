import React from "react"
import { PageHeaderProvider, usePageHeaderConfig } from "@/components/layout/page-header-context"

/**
 * Pages send their title, breadcrumb, meta and actions to the shell header (usePageHeader). In a unit test
 * there is no shell, so render this probe next to the page: it shows what the page asked for, the way
 * the shell would (title as an h1, breadcrumb labels, then meta and actions), so tests can query them.
 */
export function PageHeaderProbe() {
  const h = usePageHeaderConfig()
  if (!h) return null
  return (
    <div data-testid="page-header">
      <h1>{h.title}</h1>
      {h.breadcrumb ? <span data-testid="page-header-breadcrumb">{h.breadcrumb.map((c) => c.label).join(" / ")}</span> : null}
      {h.subtitle ?? null}
      {h.meta ?? null}
      {h.actions ?? null}
    </div>
  )
}

/** Wrap a page element so its usePageHeader() output is rendered by PageHeaderProbe. */
export function withPageHeader(ui) {
  return (
    <PageHeaderProvider>
      <PageHeaderProbe />
      {ui}
    </PageHeaderProvider>
  )
}
