"use client";

import { memo } from "react";
import { StatBox, StatGrid } from "@/components/ui/stat-box";

// Memoized: sits beside other dashboard widgets and should not re-render when a
// sibling widget updates; only its count props matter.
//
// `totalIssuesState` is one of 'live' | 'stale' | 'error' | 'loading' — the
// Total Issues tile renders differently for each so a failed/unavailable
// live query never looks identical to a fresh result (previously it could
// silently show a cached, possibly-outdated `project.total_issues` snapshot,
// or even a fabricated 0, with no visual distinction from live data).
//
// Restyled to the design reference's stat boxes; the states are unchanged.
function SEOSummaryPanel({ pagesCrawled = 0, totalIssues = null, totalIssuesState = 'live', criticalIssues = 0 }) {
  const total = (() => {
    if (totalIssuesState === 'error') return { value: '—', sub: 'Unable to load right now — this is not a count of zero issues.', dim: true };
    if (totalIssuesState === 'stale') return { value: totalIssues, sub: 'Cached from the last completed audit; may be out of date.', dim: true };
    return { value: totalIssues ?? 0, sub: 'All categories, including Accessibility', dim: false };
  })();

  return (
    <StatGrid min={150} label="Issues summary">
      <StatBox label="Pages crawled" value={pagesCrawled} accent="#0A86A0" sub="In the latest audit" href="/app/onpage" ariaLabel="Pages crawled: open the On-Page issues" />
      {/* "All Categories" on purpose: it includes Accessibility, so it can differ from the On-Page tab's total. */}
      <StatBox label="Total issues" value={total.value} accent={total.dim ? "#C9CDDA" : "#7647D1"}
        valueClassName={total.dim ? "text-text-faint" : undefined} sub={total.sub} href="/app/dashboard/issues" />
      <StatBox label="Critical" value={criticalIssues} accent="#DC2626" valueClassName={criticalIssues > 0 ? "text-poor-ink" : undefined} sub="Fix these first" href="/app/dashboard/issues" ariaLabel="Critical issues: open the issue list" />
    </StatGrid>
  );
}

export default memo(SEOSummaryPanel);
