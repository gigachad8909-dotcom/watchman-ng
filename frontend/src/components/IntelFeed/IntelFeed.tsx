import { useMemo, useState, useCallback } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import { fetchIncidents } from '../../api/incidents';
import { formatCategory, timeAgo } from '../../utils/formatters';
import { NIGERIA_STATES } from '../../utils/nigeriaGeo';
import type { Incident } from '../../types';

const SEV_COLOR: Record<string, string> = {
  critical: '#d94a2f', high: '#d68b3a', medium: '#c9a84c', low: '#6b8a5a',
};
const CAT_COLOR: Record<string, string> = {
  kidnapping: '#d94a2f', robbery: '#d68b3a', terrorism: '#d94a2f', bombing: '#c9a84c',
  cult_violence: '#ec4899', shooting: '#d94a2f', protest: '#3b82f6', scam: '#8b5cf6',
  accident: '#d68b3a', flood: '#06b6d4', fire: '#ea580c', other: '#6b6359',
};
const CONF_PCT: Record<string, number> = { CONFIRMED: 95, LIKELY: 72, POSSIBLE: 48, UNCONFIRMED: 22 };
const CONF_COLOR: Record<string, string> = {
  CONFIRMED: '#6b8a5a', LIKELY: '#3b82f6', POSSIBLE: '#c9a84c', UNCONFIRMED: '#6b6359',
};

function confLabel(score: number): string {
  if (score >= 0.85) return 'CONFIRMED';
  if (score >= 0.65) return 'LIKELY';
  if (score >= 0.45) return 'POSSIBLE';
  return 'UNCONFIRMED';
}

type TimeFilter = '24h' | '48h' | '7d' | '14d' | '30d' | 'all';

export default function IntelFeed() {
  const incidents       = useIncidentStore(s => s.incidents);
  const setIncidents    = useIncidentStore(s => s.setIncidents);
  const selectedIncident = useIncidentStore(s => s.selectedIncident);
  const selectIncident  = useIncidentStore(s => s.selectIncident);
  const filters         = useIncidentStore(s => s.filters);
  const loading         = useIncidentStore(s => s.loading);
  const timeFilter      = useIncidentStore(s => s.feedTimeFilter) as TimeFilter;
  const setTimeFilter   = useIncidentStore(s => s.setFeedTimeFilter);
  const statusFilter    = useIncidentStore(s => s.feedStatusFilter);
  const setStatusFilter = useIncidentStore(s => s.setFeedStatusFilter);
  const totalInDb       = useIncidentStore(s => s.totalInDb);
  const intelFeedOpen   = useIncidentStore(s => s.intelFeedOpen);
  const toggleIntelFeed = useIncidentStore(s => s.toggleIntelFeed);

  const [customFrom, setCustomFrom] = useState('');
  const [customTo,   setCustomTo]   = useState('');
  const [loadingMore, setLoadingMore] = useState(false);

  const loadByDateRange = useCallback(async (from: string, to: string) => {
    setLoadingMore(true);
    try {
      const page = await fetchIncidents({ pageSize: 500, filters: { dateFrom: from, dateTo: to } });
      const existingIds = new Set(incidents.map(i => i.id));
      const newOnes = page.items.filter(i => !existingIds.has(i.id));
      if (newOnes.length > 0) setIncidents([...incidents, ...newOnes]);
      useIncidentStore.getState().setTotalInDb(page.total);
    } catch {}
    setLoadingMore(false);
  }, [incidents, setIncidents]);

  const handleCustomFrom = useCallback((val: string) => {
    setCustomFrom(val);
    setTimeFilter('all');
    if (val) loadByDateRange(val, customTo || new Date().toISOString().split('T')[0]);
  }, [customTo, loadByDateRange, setTimeFilter]);

  const handleCustomTo = useCallback((val: string) => {
    setCustomTo(val);
    setTimeFilter('all');
    if (customFrom) loadByDateRange(customFrom, val || new Date().toISOString().split('T')[0]);
  }, [customFrom, loadByDateRange, setTimeFilter]);

  const filtered = useMemo(() => {
    const base = useIncidentStore.getState().filteredIncidents();
    if (customFrom || customTo) {
      const fromMs = customFrom ? new Date(customFrom + 'T00:00:00').getTime() : 0;
      const toMs   = customTo   ? new Date(customTo   + 'T23:59:59').getTime() : Date.now() + 86_400_000;
      return base.filter(i => {
        const t = new Date(i.occurredAt).getTime();
        return t >= fromMs && t <= toMs;
      }).sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
    }
    return base.sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
  }, [incidents, timeFilter, customFrom, customTo, statusFilter, filters.categories, filters.states, filters.searchQuery]);

  const handleSelect = useCallback((incident: Incident) => {
    selectIncident(selectedIncident?.id === incident.id ? null : incident);
  }, [selectIncident, selectedIncident?.id]);

  if (!intelFeedOpen) return null;

  return (
    <aside className="intel-feed-panel flex-shrink-0 flex flex-col overflow-hidden w-full md:w-[380px] lg:w-[420px] bg-panel border-l border-border fixed inset-0 z-[1200] md:relative md:inset-auto md:z-auto">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[10px] mono uppercase tracking-widest text-muted-fg">Active Dispatch Feed</h3>
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse-dot" />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] mono text-primary tabular-nums">
              {filtered.length} UPDATES
              {loadingMore && <span className="ml-1 text-sev-medium animate-pulse">•••</span>}
            </span>
            <button
              onClick={toggleIntelFeed}
              className="text-muted-fg hover:text-heading transition-colors"
              title="Collapse"
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M3 2l4 4-4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Time filter */}
        <div className="flex items-center gap-1 px-4 pb-2 overflow-x-auto scroll-thin">
          {(['24h', '48h', '7d', '14d', '30d', 'all'] as TimeFilter[]).map(t => (
            <button
              key={t}
              onClick={() => setTimeFilter(t)}
              className={`px-2 py-1 text-[10px] mono uppercase tracking-widest transition-colors shrink-0 ${
                timeFilter === t
                  ? 'bg-primary text-background'
                  : 'text-muted-fg hover:text-heading'
              }`}
            >
              {t}
            </button>
          ))}
          <div className="flex-1" />
          <select
            value=""
            onChange={e => {
              const val = e.target.value;
              if (!val) return;
              const current = filters.states;
              useIncidentStore.getState().setFilters({
                states: current.includes(val) ? current.filter(s => s !== val) : [...current, val],
              });
            }}
            className="custom-select bg-surface border border-border text-[10px] mono px-2 py-1 text-body outline-none max-w-[120px] shrink-0"
          >
            <option value="">{filters.states.length ? `${filters.states.length} States` : 'All States'}</option>
            {[...NIGERIA_STATES].map(s => (
              <option key={s} value={s}>{filters.states.includes(s) ? `✓ ${s}` : s}</option>
            ))}
          </select>
          {filters.states.length > 0 && (
            <button onClick={() => useIncidentStore.getState().setFilters({ states: [] })} className="text-[9px] text-primary mono ml-1">✕</button>
          )}
        </div>

        {/* Confidence filter */}
        <div className="flex items-center gap-1 px-4 pb-2 overflow-x-auto scroll-thin">
          {([['all', 'ALL'], ['verified', 'CONF'], ['likely', 'LIKELY'], ['possible', 'POSS'], ['unconfirmed', 'UNCONF']] as const).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setStatusFilter(val)}
              className={`px-2 py-1 text-[9px] mono uppercase tracking-widest transition-colors shrink-0 border ${
                statusFilter === val
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-transparent text-muted-fg hover:text-heading'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Date range */}
        <div className="flex items-center gap-2 px-4 pb-3">
          <span className="text-[9px] mono text-muted-fg shrink-0">FROM</span>
          <input type="date" value={customFrom} onChange={e => handleCustomFrom(e.target.value)}
            className="flex-1 min-w-0 bg-surface border border-border text-[10px] mono px-2 py-1 text-body outline-none focus:border-primary transition-colors"
            style={{ colorScheme: 'dark' }} />
          <span className="text-[9px] mono text-muted-fg shrink-0">TO</span>
          <input type="date" value={customTo} onChange={e => handleCustomTo(e.target.value)}
            className="flex-1 min-w-0 bg-surface border border-border text-[10px] mono px-2 py-1 text-body outline-none focus:border-primary transition-colors"
            style={{ colorScheme: 'dark' }} />
          {(customFrom || customTo) && (
            <button onClick={() => { setCustomFrom(''); setCustomTo(''); setTimeFilter('48h'); }}
              className="text-[9px] text-primary mono">✕</button>
          )}
        </div>
      </div>

      {/* Feed list */}
      <div className="flex-1 overflow-y-auto scroll-thin">
        {loading ? (
          <LoadingSkeleton />
        ) : filtered.length === 0 ? (
          <EmptyState />
        ) : (
          filtered.map(incident => (
            <DispatchCard
              key={incident.id}
              incident={incident}
              active={selectedIncident?.id === incident.id}
              onClick={() => handleSelect(incident)}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-border flex justify-between items-center shrink-0">
        <div className="flex flex-col">
          <span className="text-[9px] mono text-muted-fg uppercase tracking-widest">Operator Status</span>
          <span className="text-[9px] mono text-sev-low uppercase tracking-widest">System Nominal</span>
        </div>
        <div className="flex gap-2 items-center">
          <span className="w-1.5 h-1.5 bg-primary rounded-full animate-pulse-dot" />
          <span className="text-[9px] mono text-heading uppercase tracking-widest">Sync Active</span>
        </div>
      </div>
    </aside>
  );
}

function DispatchCard({ incident, active, onClick }: { incident: Incident; active: boolean; onClick: () => void }) {
  const sevColor = SEV_COLOR[incident.severity] ?? '#6b6359';
  const catColor = CAT_COLOR[incident.category] ?? '#6b6359';
  const conf = confLabel(incident.confidenceScore);
  const confColor = CONF_COLOR[conf] ?? '#6b6359';
  const time = new Date(incident.occurredAt).toISOString().slice(11, 16);
  const dim = incident.severity === 'low' ? 'opacity-60' : incident.severity === 'medium' ? 'opacity-85' : '';

  return (
    <button
      onClick={onClick}
      className={`intel-item w-full text-left p-4 border-l-2 transition-all group relative ${active ? 'ring-1 ring-primary/40' : ''} ${dim}`}
      style={{ borderLeftColor: sevColor }}
    >
      <div className="flex justify-between items-start mb-2">
        <span
          className="text-[9px] mono uppercase tracking-tighter border px-1 py-0.5"
          style={{ color: sevColor, borderColor: `${sevColor}55` }}
        >
          {incident.severity.toUpperCase()}
        </span>
        <span className="text-[10px] mono text-muted-fg tabular-nums">{time}</span>
      </div>
      <h4 className="text-heading text-[12px] font-semibold leading-tight mb-2 uppercase mono line-clamp-2">
        {incident.location.state}: {incident.title}
      </h4>
      <div className="flex justify-between text-[10px] mono text-muted-fg uppercase tracking-wide">
        <span className="truncate pr-2">{incident.location.lga} · {timeAgo(incident.occurredAt)}</span>
        <span style={{ color: confColor }} className="tabular-nums shrink-0">{CONF_PCT[conf] ?? 22}% CONF</span>
      </div>
      {((incident.fatalities ?? 0) > 0 || (incident.injuries ?? 0) > 0) && (
        <div className="flex gap-3 mt-1.5 text-[9px] mono">
          {(incident.fatalities ?? 0) > 0 && <span className="text-sev-critical">{incident.fatalities} KIA</span>}
          {(incident.injuries ?? 0) > 0 && <span className="text-sev-high">{incident.injuries} WIA</span>}
        </div>
      )}
    </button>
  );
}

function LoadingSkeleton() {
  return (
    <div className="p-4 space-y-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="flex gap-2">
            <div className="h-3 w-16 skeleton" />
            <div className="flex-1" />
            <div className="h-3 w-10 skeleton" />
          </div>
          <div className="h-4 w-full skeleton" />
          <div className="h-4 w-3/4 skeleton" />
          <div className="h-3 w-1/2 skeleton" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full p-8 text-center">
      <div className="w-12 h-12 border border-border flex items-center justify-center mb-3">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-muted-fg">
          <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 6v4M10 13h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
      <p className="text-sm text-body mono uppercase tracking-widest">No dispatches found</p>
      <p className="text-[10px] text-muted-fg mono mt-1 uppercase tracking-wider">Adjust filters or time range</p>
    </div>
  );
}
