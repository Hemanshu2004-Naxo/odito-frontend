import { DashboardProviders } from "@/providers/dashboard-providers"
import { DashboardThemeProvider } from "@/providers/DashboardThemeProvider"
import { OditoAppScope } from "@/providers/OditoAppScope"
import AppMain from "@/components/layout/AppMain"
import DashboardLayout from "@/components/layout/dashboard-layout"
import { AuthGuard } from "@/components/guards/AuthGuard"
import { ProjectAuditGuard } from "@/components/guards/ProjectAuditGuard"
import SeoScanBar from "@/components/dashboard/seo-scan/SeoScanBar"
import PageHistory from "@/components/dashboard/history/PageHistory"
import DesignJobsWatcher from "@/components/social-media/DesignJobsWatcher"

// Every route under /app/* is an authenticated, per-user application screen
// (dashboard, settings, project data, ...), never public marketing content —
// applied once here rather than per-page so no future route under /app/*
// can accidentally end up indexable. Canonical URLs are not a fix for these
// pages; they should not appear in search results at all.
export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Shared layout for all dashboard routes.
 *
 * DashboardThemeProvider is intentionally scoped here — it manages the user's
 * light/dark preference only while they are inside the dashboard. On unmount it
 * restores the landing dark theme automatically.
 */
export default function DashboardGroupLayout({ children }) {
  return (
    <DashboardThemeProvider defaultTheme="light">
      <OditoAppScope />
      <AuthGuard>
        <DashboardProviders>
          <DashboardLayout>
            <div className="flex flex-1 flex-col">
              <div className="@container/main flex flex-1 flex-col">
                <AppMain>
                  <ProjectAuditGuard>
                    <SeoScanBar />
                    <PageHistory />
                    {/* "your design is done" - a design job keeps running on the server when its page is left */}
                    <DesignJobsWatcher />
                    {children}
                  </ProjectAuditGuard>
                </AppMain>
              </div>
            </div>
          </DashboardLayout>
        </DashboardProviders>
      </AuthGuard>
    </DashboardThemeProvider>
  )
}
