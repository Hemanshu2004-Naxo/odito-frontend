import { DashboardThemeProvider } from "@/providers/DashboardThemeProvider"

/**
 * Layout for /onboarding (the "add a project" chat).
 *
 * Without this, onboarding sat outside every theme provider, so <html> kept
 * the root layout's hard-coded `dark` class and the page was always dark.
 * It now shares the dashboard's preference (same "dashboard-theme" storage
 * key and the same "light" default as the /app/* shell), so it matches the
 * theme the user picked in the app. DarkRestorer inside the provider puts
 * `dark` back on <html> when the user leaves for a landing page.
 */
export default function OnboardingLayout({ children }) {
  return (
    <DashboardThemeProvider defaultTheme="light">
      {children}
    </DashboardThemeProvider>
  )
}
