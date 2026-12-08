"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ThemeProvider } from "next-themes";

/**
 * Restores the landing dark theme when the user navigates away from the dashboard.
 * Runs as a cleanup effect so the transition is synchronous with React's commit phase —
 * no visible flash between dashboard and landing pages.
 */
function DarkRestorer() {
  useEffect(() => {
    return () => {
      document.documentElement.classList.add("dark");
    };
  }, []);
  return null;
}

/**
 * Isolated ThemeProvider for dashboard routes only.
 *
 * - Uses storageKey "dashboard-theme" so it never touches the landing theme.
 * - Defaults to `defaultTheme` (dark unless the layout says otherwise; the
 *   /app/* shell passes "light" because the odito.ai design reference is a
 *   light design); a stored dashboard preference always wins.
 * - On unmount (leaving dashboard), DarkRestorer adds "dark" back to <html>
 *   so landing pages are always restored to their intended dark appearance.
 *
 * @param {{ children: React.ReactNode, defaultTheme?: "light" | "dark" | "system" }} props
 */
export function DashboardThemeProvider({ children, defaultTheme = "dark" }) {
  const pathname = usePathname();
  // Social Media AI is light-only for now (user decision 2026-12-07): its colours are not theme tokens yet.
  // The stored preference is kept; it applies again on every other page.
  const forcedTheme = pathname?.startsWith("/app/social-media") ? "light" : undefined;
  return (
    <ThemeProvider
      attribute="class"
      forcedTheme={forcedTheme}
      defaultTheme={defaultTheme}
      enableSystem
      storageKey="dashboard-theme"
      disableTransitionOnChange
    >
      <DarkRestorer />
      {children}
    </ThemeProvider>
  );
}
