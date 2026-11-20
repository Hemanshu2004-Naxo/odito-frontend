"use client"

import { createContext, useContext, useEffect, useMemo, useState } from "react"

/**
 * Lets a page fill the shell's page header (components/site-header.jsx) the
 * way the odito.ai design reference lays it out:
 *
 *   [breadcrumb]                      [meta]  [actions…]
 *   [title]  ·  [subtitle]
 *
 * A page that never calls usePageHeader gets the defaults the header derives
 * from the sidebar (breadcrumb "Dashboard / SEO / <group>", title = the
 * page's sidebar label).
 *
 * @typedef {Object} PageHeaderConfig
 * @property {string} [title]        h1 text (reference: 24px on sub-pages, 22px on Dashboard)
 * @property {React.ReactNode} [subtitle]  13px line under the title (Dashboard: "Audit #1 · …")
 * @property {{ label: string, href?: string, current?: boolean }[] | null} [breadcrumb]  null hides it; `current` = the bold last crumb
 * @property {React.ReactNode} [meta]     right-aligned 12px note ("Updated Nov 16, 2026")
 * @property {React.ReactNode} [actions]  page buttons, rendered before the shell's own
 * @property {"page" | "dashboard"} [size] "dashboard" = 22px title with subtitle below
 */

const PageHeaderContext = createContext({ config: null, setConfig: () => {} })

/** @param {{ children: React.ReactNode }} props */
export function PageHeaderProvider({ children }) {
  const [config, setConfig] = useState(null)
  const value = useMemo(() => ({ config, setConfig }), [config])
  return <PageHeaderContext.Provider value={value}>{children}</PageHeaderContext.Provider>
}

/**
 * Set this page's header. Cleared again when the page unmounts.
 * Pass a memoised object (or primitives) so it is not re-applied every render.
 *
 * @param {PageHeaderConfig | null} config
 */
export function usePageHeader(config) {
  const { setConfig } = useContext(PageHeaderContext)
  useEffect(() => {
    setConfig(config)
    return () => setConfig(null)
  }, [config, setConfig])
}

/** @returns {PageHeaderConfig | null} what the current page asked for, if anything */
export function usePageHeaderConfig() {
  return useContext(PageHeaderContext).config
}
