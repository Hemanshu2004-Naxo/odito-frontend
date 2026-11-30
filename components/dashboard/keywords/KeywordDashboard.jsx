"use client"

import React, { useState, useCallback, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import apiService from '@/lib/apiService';
import { usePageHeader } from '@/components/layout/page-header-context';
import { Button } from '@/components/ui/button';
import UserAddedKeywords from './components/UserAddedKeywords';
import AddKeywordModal from './components/AddKeywordModal';
import { RankingKpis, RankingSummaryBand, RankingDistribution } from './components/RankingOverview';
import { buildRankingSummary } from './components/rankingSummary';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query/keys';
import { useKeywords, useDeleteKeyword, useRankingComparison } from '@/hooks/useKeywordQueries';
import { useReportRange } from '@/hooks/useReportRange';
import RangeTabs from '@/components/dashboard/reporting/RangeTabs';
import { compareDevice, bandPoints } from './components/rankingComparison';
import './styles/keywords.css';

export default function KeywordDashboard() {
  const queryClient = useQueryClient();
  const { activeProject } = useProject();
  const projectId = activeProject?._id;

  // React Query owns the data/loading/error state — no manual useState/useEffect.
  const { data: response, isLoading, isError, error, refetch } = useKeywords(projectId);
  const deleteMutation = useDeleteKeyword(projectId);

  // Set of keyword strings currently being rescanned — drives per-row spinner
  const [rescanningKeywords, setRescanningKeywords] = useState(new Set());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  // Distinct from a DataForSEO scan_error (which the backend already
  // reports as a normal 200 success with last_scan_status='error' — see
  // UserAddedKeywords.jsx's "Scan Error" row state). This is for a HARD
  // failure of the rescan request itself (network drop, cooldown 429,
  // unexpected 500) that never reaches that success path at all — those
  // used to be swallowed with only a console.error, leaving the row
  // silently unchanged with no feedback that anything went wrong.
  const [rescanError, setRescanError] = useState(null);

  const rankingData = response?.data?.[0] ?? null;
  const usage = rankingData?.usage ?? null;

  // Was a hardcoded "GOOGLE US" regardless of the project's actual location —
  // e.g. always wrong for a project like Nashik, Maharashtra, India, whose
  // rankings are genuinely checked against location_code 9040235 (India), not
  // the US. rankingData.country already carries the real value (see
  // SeoRankingCurrent's country field / getProjectRankings) — no change to
  // any ranking/location logic, this only corrects what the label displays.
  //
  // The `|| 'US'` that used to sit here was the same bug one layer down:
  // a project with no keywords checked yet (rankingData null, or a
  // canonical doc predating the location-resolution fixes in
  // seoOnboardingController.js) has no real country to show — falling back
  // to 'US' made that indistinguishable from a real US-targeted project.
  // Distinguish it explicitly instead.
  const trackingCountryLabel = rankingData?.country ?? null;

  const handleRescanKeyword = useCallback(async (keyword) => {
    if (!projectId || rescanningKeywords.has(keyword)) return;

    setRescanError(null);
    setRescanningKeywords(prev => new Set(prev).add(keyword));
    try {
      await apiService.rescanKeyword(projectId, keyword);
      // Rescan changes rank data but not the tracked-keyword count/usage —
      // a simple refetch keeps this in sync with React Query's cache
      // without hand-rolling a local-state merge (the old approach). A
      // DataForSEO-side scan failure still resolves here successfully
      // (200, last_scan_status='error' on the keyword) — this refetch is
      // what makes that row's "Scan Error" state show up without a manual
      // page reload.
      await refetch();
      // The rescan changed this keyword's rank and history: an open row must not keep showing the old ones. Open rows refetch now,
      // closed ones refetch the next time they are opened.
      queryClient.invalidateQueries({ queryKey: queryKeys.keywords.details(projectId) });
    } catch (err) {
      // A hard failure of the REQUEST itself (network drop, the 30-minute
      // cooldown's 429, an unexpected 500) — never silently reverted to
      // whatever the row showed before; the user is told the rescan itself
      // didn't go through.
      console.error('Rescan failed for keyword:', keyword, err);
      setRescanError({ keyword, message: err?.message || 'Failed to rescan this keyword. Please try again.' });
    } finally {
      setRescanningKeywords(prev => {
        const next = new Set(prev);
        next.delete(keyword);
        return next;
      });
    }
  }, [projectId, rescanningKeywords, refetch]);

  const handleDeleteKeyword = useCallback((keyword) => {
    setDeleteError(null);
    deleteMutation.mutate(keyword, {
      onError: (err) => {
        setDeleteError(err?.message || 'Failed to remove keyword. Please try again.');
      },
    });
  }, [deleteMutation]);

  const atLimit = usage?.limit !== null && usage?.limit !== undefined && usage.used >= usage.limit;
  const keywords = useMemo(() => rankingData?.keywords ?? [], [rankingData]);

  // What the table shows: which device's position the bands / sorting use, an optional band, and the search box.
  const [device, setDevice] = useState('desktop');
  const [band, setBand] = useState(null);
  const [query, setQuery] = useState('');
  const summary = useMemo(() => buildRankingSummary(keywords, device), [keywords, device]);

  // The selected range (shared with the other reports): saved positions then vs. now. A database read; it never checks a ranking.
  const [range, setRange] = useReportRange();
  const cmpQuery = useRankingComparison(projectId, range);
  const cmpData = cmpQuery.data?.data ?? null;
  const comparison = useMemo(() => ({
    status: cmpData ? 'success' : cmpQuery.isError ? 'error' : 'loading',
    range: cmpData?.range ?? range,
    updating: cmpQuery.isPlaceholderData && cmpQuery.isFetching,
    baselineAt: cmpData?.baselineAt ?? null,
    desktop: compareDevice(keywords, cmpData?.baselines, 'desktop'),
    mobile: compareDevice(keywords, cmpData?.baselines, 'mobile'),
    points: bandPoints(cmpData, summary),
    hasHistory: (cmpData?.points?.length ?? 0) > 0,
  }), [cmpData, cmpQuery.isError, cmpQuery.isPlaceholderData, cmpQuery.isFetching, range, keywords, summary]);

  // The title, breadcrumb, "Google India · checked …" note and the mint "+ Add keywords" button live in the shell header (design reference).
  const lastChecked = rankingData?.last_scanned_at || rankingData?.created_at || null;
  const usageText = usage ? (usage.limit === null ? `${usage.used} tracked` : `${usage.used} of ${usage.limit} tracked · ${usage.remaining} remaining`) : null;
  const header = useMemo(() => ({
    title: 'Keyword ranking',
    breadcrumb: [{ label: 'Dashboard', href: '/app/dashboard' }, { label: 'SEO' }, { label: 'Rankings & traffic', href: '/app/domain-overview' }],
    meta: (
      <span className="block text-right text-[12px] leading-[1.5] text-text-faint" data-testid="kw-meta">
        <span className="block">{trackingCountryLabel ? `Google ${trackingCountryLabel}` : 'Location not yet set'}{lastChecked ? ` · checked ${new Date(lastChecked).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}</span>
        {usageText ? <span className="block" data-testid="kw-usage" style={atLimit ? { color: 'var(--poor-ink)', fontWeight: 700 } : undefined}>{usageText}</span> : null}
      </span>
    ),
    actions: (
      <Button type="button" variant="accent" onClick={() => setIsAddModalOpen(true)} disabled={atLimit} title={atLimit ? 'Maximum keywords reached for your current plan. Upgrade your subscription to track more keywords.' : undefined} data-testid="kw-add">
        <Plus className="size-4" aria-hidden />Add keywords
      </Button>
    ),
  }), [trackingCountryLabel, lastChecked, usageText, atLimit]);
  usePageHeader(header);

  const notice = (text, onDismiss) => (
    <div role="alert" className="flex items-center justify-between gap-2.5 rounded-[12px] border border-poor-border bg-poor-surface-soft px-3.5 py-2.5 text-[13px] text-poor-ink">
      <span>{text}</span>
      <button type="button" onClick={onDismiss} className="rounded text-[12px] font-bold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-indigo/40">Dismiss</button>
    </div>
  );
  const showOverview = !isLoading && !isError && keywords.length > 0;

  return (
    <div className="keyword-dashboard flex flex-col gap-[18px]">
      {atLimit ? <p className="m-0 text-[13px] text-poor-ink">Maximum keywords reached for your current plan. Upgrade your subscription to track more keywords.</p> : null}
      {deleteError ? notice(deleteError, () => setDeleteError(null)) : null}
      {rescanError ? notice(`Scan failed for "${rescanError.keyword}": ${rescanError.message}`, () => setRescanError(null)) : null}

      {showOverview ? (
        <>
          <div className="flex justify-end"><RangeTabs value={range} onChange={setRange} className="w-full sm:w-auto" /></div>
          <RankingKpis summary={summary} device={device} loading={false} comparison={comparison} />
          <RankingSummaryBand summary={summary} comparison={comparison} />
          <RankingDistribution summary={summary} device={device} onDevice={setDevice} band={band} onBand={setBand} />
        </>
      ) : null}

      <UserAddedKeywords
        projectId={projectId}
        data={rankingData}
        loading={isLoading}
        error={isError ? (error?.message || 'Failed to load tracked keywords') : null}
        onRefresh={refetch}
        onRescan={handleRescanKeyword}
        onDelete={handleDeleteKeyword}
        rescanningKeywords={rescanningKeywords}
        deletingKeyword={deleteMutation.isPending ? deleteMutation.variables : null}
        device={device}
        band={band}
        query={query}
        onQuery={setQuery}
      />

      <AddKeywordModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        projectId={projectId}
        existingKeywords={keywords.map(k => k.keyword)}
        usage={usage}
      />
    </div>
  );
}
