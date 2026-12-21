import React from 'react';
import theme from '../theme';
import PageShell from '../components/PageShell';
import SectionHeader from '../components/SectionHeader';

/**
 * Homepage Audit PDF — Google page-1 keywords (DataForSEO), after the score breakdown.
 * Reads pdfData.sections.keywords (homepageAuditPdfMapper _buildKeywordsSection). Not rendered when `available` is false.
 */

const INTENT = {
  informational: { label: 'Learn', color: '#7dd3fc' },
  navigational: { label: 'Find a place', color: '#d8b4fe' },
  commercial: { label: 'Compare', color: '#fcd34d' },
  transactional: { label: 'Buy / book', color: '#86efac' },
};

const KD_BANDS = [
  { min: 70, label: 'Hard', color: theme.color.red },
  { min: 50, label: 'Difficult', color: theme.color.orange },
  { min: 30, label: 'Moderate', color: theme.color.amber },
  { min: 0, label: 'Easy', color: theme.color.green },
];

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en');
const fmt = (n) => (isNum(n) ? (n >= 10000 ? compact.format(n) : whole.format(Math.round(n))) : '—');

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={theme.color.white} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function StatCard({ label, value, sub, accent }) {
  return (
    <div style={{
      flex: 1, background: theme.color.card, border: `1px solid ${theme.color.border}`, borderLeft: `3px solid ${accent}`,
      borderRadius: 10, padding: '12px 14px', breakInside: 'avoid',
    }}>
      <div style={{ fontSize: 9, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: theme.color.textMuted }}>{label}</div>
      <div style={{ marginTop: 6, fontSize: 24, fontWeight: 700, color: theme.color.white, lineHeight: 1 }}>{value}</div>
      <div style={{ marginTop: 6, fontSize: 9, color: theme.color.textSecondary }}>{sub}</div>
    </div>
  );
}

function Change({ change }) {
  if (!change || change.kind === 'unknown' || change.kind === 'same') return <span style={{ color: theme.color.textMuted }}>—</span>;
  if (change.kind === 'new') return <span style={{ color: theme.color.cyan, fontWeight: 700, fontSize: 9 }}>NEW</span>;
  const up = change.kind === 'up';
  return <span style={{ color: up ? theme.color.green : theme.color.red, fontWeight: 600 }}>{up ? '▲' : '▼'}{change.amount}</span>;
}

function Difficulty({ value }) {
  if (!isNum(value)) return <span style={{ color: theme.color.textMuted }}>—</span>;
  const band = KD_BANDS.find((b) => value >= b.min);
  return <span style={{ color: band.color, fontWeight: 600 }}>{band.label} · {Math.round(value)}</span>;
}

const th = { padding: '8px 6px', fontSize: 8, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: theme.color.textMuted, textAlign: 'left' };
const td = { padding: '7px 6px', fontSize: 10, color: theme.color.textSecondary, borderTop: `1px solid ${theme.color.border}`, verticalAlign: 'top' };

export default function PageKeywordRankings({ pdfData }) {
  const k = pdfData?.sections?.keywords;
  if (!k?.available) return null;
  const rows = Array.isArray(k.rows) ? k.rows : [];
  const where = k.location ? `Google ${k.location}` : 'Google';

  return (
    <PageShell>
      <div style={{ marginTop: 44 }}>
        <SectionHeader icon={<SearchIcon />} label="Keywords on Google Page 1" />
      </div>
      <p style={{ marginTop: 14, fontSize: 11, color: theme.color.textSecondary, lineHeight: 1.5 }}>
        Keywords this website ranks for in positions 1–10 on {where}, with estimated monthly visits from each.
      </p>

      {rows.length === 0 ? (
        <div style={{ marginTop: 22, background: theme.color.card, border: `1px solid ${theme.color.border}`, borderRadius: 12, padding: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: theme.color.white }}>No page-1 keywords found on {where} yet</div>
          <div style={{ marginTop: 8, fontSize: 11, color: theme.color.textSecondary }}>
            This site does not rank in the top 10 for any keyword we track. Fixing the issues in this report is the first step to getting there.
          </div>
        </div>
      ) : (
        <>
          <div style={{ marginTop: 20, display: 'flex', gap: 10 }}>
            <StatCard label="Page 1 keywords" value={fmt(k.totalCount)} sub="Positions 1–10" accent={theme.color.textSecondary} />
            <StatCard label="Top 3" value={fmt(k.top3)} sub="Positions 1–3" accent={theme.color.green} />
            <StatCard label="Rest of page 1" value={fmt(k.rest4to10)} sub="Positions 4–10" accent="#3b82f6" />
            <StatCard label="Visits / month" value={fmt(k.traffic)} sub="Estimated" accent={theme.color.cyan} />
          </div>

          <div style={{ marginTop: 18, background: theme.color.card, border: `1px solid ${theme.color.border}`, borderRadius: 12, padding: '4px 10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: theme.font.display }}>
              <thead>
                <tr>
                  <th style={th}>Keyword / page</th>
                  <th style={th}>Pos.</th>
                  <th style={th}>Change</th>
                  <th style={th}>Visits/mo</th>
                  <th style={th}>Searches</th>
                  <th style={th}>Difficulty</th>
                  <th style={th}>Intent</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.keyword} style={{ breakInside: 'avoid' }}>
                    <td style={{ ...td, maxWidth: 230 }}>
                      <div style={{ color: theme.color.white, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.keyword}</div>
                      {r.path && <div style={{ marginTop: 2, fontSize: 8, color: theme.color.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.path}</div>}
                    </td>
                    <td style={{ ...td, color: isNum(r.position) && r.position <= 3 ? theme.color.green : '#60a5fa', fontWeight: 700 }}>{isNum(r.position) ? `#${r.position}` : '—'}</td>
                    <td style={td}><Change change={r.change} /></td>
                    <td style={{ ...td, color: theme.color.white, fontWeight: 600 }}>{fmt(r.traffic)}</td>
                    <td style={td}>{fmt(r.volume)}</td>
                    <td style={td}><Difficulty value={r.difficulty} /></td>
                    <td style={{ ...td, color: INTENT[r.intent]?.color ?? theme.color.textMuted }}>{INTENT[r.intent]?.label ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {isNum(k.totalCount) && k.totalCount > rows.length && (
            <div style={{ marginTop: 10, fontSize: 9, color: theme.color.textMuted }}>
              Showing the top {rows.length} of {whole.format(k.totalCount)} page-1 keywords, by estimated visits.
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}
