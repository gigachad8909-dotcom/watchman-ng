import { useMemo } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import { formatCategory } from '../../utils/formatters';
import type { IncidentCategory } from '../../types';

const CATEGORY_ORDER: IncidentCategory[] = [
  'kidnapping', 'robbery', 'terrorism', 'bombing',
  'cult_violence', 'shooting', 'protest',
  'scam', 'accident', 'flood', 'fire', 'other',
];

const CAT_COLORS: Record<string, string> = {
  kidnapping:    '#d94a2f',
  robbery:       '#d68b3a',
  terrorism:     '#d94a2f',
  bombing:       '#c9a84c',
  cult_violence: '#ec4899',
  shooting:      '#d94a2f',
  protest:       '#3b82f6',
  scam:          '#8b5cf6',
  accident:      '#d68b3a',
  flood:         '#06b6d4',
  fire:          '#ea580c',
  other:         '#6b6359',
};

const GROUPS = [
  { label: 'Insurgency', sev: 'critical' as const, cats: ['terrorism', 'bombing', 'shooting'] as IncidentCategory[] },
  { label: 'Crime',      sev: 'high'     as const, cats: ['kidnapping', 'robbery'] as IncidentCategory[] },
  { label: 'Civil',      sev: 'medium'   as const, cats: ['protest'] as IncidentCategory[] },
  { label: 'Underworld', sev: 'high'     as const, cats: ['cult_violence'] as IncidentCategory[] },
  { label: 'Nature',     sev: 'low'      as const, cats: ['flood', 'fire', 'accident'] as IncidentCategory[] },
  { label: 'Other',      sev: 'low'      as const, cats: ['scam', 'other'] as IncidentCategory[] },
];

const SEV_COLOR: Record<string, string> = {
  critical: '#d94a2f',
  high:     '#d68b3a',
  medium:   '#c9a84c',
  low:      '#6b8a5a',
};

export default function TypeList() {
  const incidents       = useIncidentStore(s => s.incidents);
  const filters         = useIncidentStore(s => s.filters);
  const setFilters      = useIncidentStore(s => s.setFilters);
  const openReportModal = useIncidentStore(s => s.openReportModal);
  const sidebarOpen     = useIncidentStore(s => s.sidebarOpen);
  const toggleSidebar   = useIncidentStore(s => s.toggleSidebar);
  const feedStatusFilter = useIncidentStore(s => s.feedStatusFilter);
  const setFeedStatusFilter = useIncidentStore(s => s.setFeedStatusFilter);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const inc of incidents) m[inc.category] = (m[inc.category] ?? 0) + 1;
    return m;
  }, [incidents]);

  const now = Date.now();
  const breaking   = incidents.filter(i => i.severity === 'critical' && (now - new Date(i.reportedAt).getTime()) < 3_600_000).length;
  const developing = incidents.filter(i => !i.isVerified && i.severity !== 'low').length;
  const confirmed  = incidents.filter(i => i.isVerified).length;
  const archived   = incidents.filter(i => new Date(i.occurredAt).getTime() < now - 7 * 86_400_000).length;

  const toggleCategory = (cat: IncidentCategory) => {
    const active = filters.categories.includes(cat);
    setFilters({
      categories: active
        ? filters.categories.filter(c => c !== cat)
        : [...filters.categories, cat],
    });
  };

  if (!sidebarOpen) return null;

  return (
    <aside className="type-list-panel flex-shrink-0 flex flex-col overflow-hidden w-52 bg-panel border-r border-border hide-mobile">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="text-[10px] mono uppercase tracking-widest text-muted-fg">Categories</span>
          {filters.categories.length > 0 && (
            <button
              onClick={() => setFilters({ categories: [] })}
              className="text-[9px] text-primary mono uppercase tracking-wider"
            >
              Clear
            </button>
          )}
        </div>
        <button
          onClick={toggleSidebar}
          className="w-5 h-5 flex items-center justify-center text-muted-fg hover:text-heading transition-colors"
          title="Collapse"
        >
          <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
            <path d="M6 1.5L2.5 4.5 6 7.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </div>

      {/* Groups */}
      <nav className="flex-1 overflow-y-auto scroll-thin py-1">
        {GROUPS.map(g => {
          const groupCount = g.cats.reduce((acc, c) => acc + (counts[c] ?? 0), 0);
          const allOn = g.cats.every(c => filters.categories.includes(c) || filters.categories.length === 0);
          const anyOn = g.cats.some(c => filters.categories.includes(c));
          const isFiltered = filters.categories.length > 0;
          const active = isFiltered && anyOn;
          const color = SEV_COLOR[g.sev];
          const primaryCat = g.cats[0];

          return (
            <button
              key={g.label}
              onClick={() => {
                const turnOn = isFiltered ? !allOn : true;
                if (!isFiltered) {
                  // First click: filter to just this group
                  setFilters({ categories: [...g.cats] });
                } else if (allOn) {
                  // All on: turn off
                  setFilters({ categories: filters.categories.filter(c => !g.cats.includes(c)) });
                } else {
                  // Some off: turn all on
                  const next = new Set(filters.categories);
                  g.cats.forEach(c => next.add(c));
                  setFilters({ categories: [...next] });
                }
              }}
              className={`type-row w-full text-left border-r-2 transition-all ${
                active ? 'border-r-primary bg-panel' : 'border-r-transparent'
              } ${isFiltered && !anyOn ? 'opacity-40' : ''}`}
            >
              <div className="flex flex-col gap-0.5 flex-1">
                <span className="text-[9px] mono uppercase tracking-wider" style={{ color }}>{g.label}</span>
                <span className="text-xs text-heading">{formatCategory(primaryCat)}</span>
              </div>
              <span className="mono text-xs text-muted-fg tabular-nums">{groupCount.toString().padStart(2, '0')}</span>
            </button>
          );
        })}
      </nav>

      {/* Status section */}
      <div className="border-t border-border py-2">
        <div className="px-4 py-1">
          <span className="text-[9px] mono uppercase tracking-widest text-muted-fg">Status</span>
        </div>
        {([
          ['breaking',   '⚡', 'Breaking',   breaking,   'text-sev-critical'],
          ['developing', '◆',  'Developing', developing, 'text-sev-high'],
          ['confirmed',  '✓',  'Confirmed',  confirmed,  'text-sev-low'],
          ['archived',   '▪',  'Archived',   archived,   'text-muted-fg'],
        ] as const).map(([val, icon, label, count, color]) => (
          <button
            key={val}
            onClick={() => setFeedStatusFilter(feedStatusFilter === val ? 'all' : val)}
            className={`type-row w-full text-left ${feedStatusFilter === val ? 'bg-surface' : ''}`}
          >
            <span className={`text-xs w-4 flex-shrink-0 text-center ${color}`}>{icon}</span>
            <span className={`flex-1 text-sm ${feedStatusFilter === val ? 'text-heading' : 'text-body'}`}>{label}</span>
            <span className={`text-xs font-semibold mono tabular-nums ${count > 0 ? color : 'text-muted-fg'}`}>{count}</span>
          </button>
        ))}
      </div>

      {/* Stats */}
      <div className="border-t border-border p-4 space-y-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-[9px] mono uppercase tracking-widest text-muted-fg">Total Tracked</span>
          <span className="mono text-2xl text-heading tabular-nums">{incidents.length.toString().padStart(3, '0')}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[9px] mono uppercase tracking-widest text-muted-fg">Feed Status</span>
          <span className="mono text-[10px] text-sev-low uppercase tracking-wider">● Streaming</span>
        </div>
      </div>

      {/* Report button */}
      <div className="p-3 border-t border-border">
        <button onClick={openReportModal} className="w-full btn-primary py-2.5 text-[10px]">
          + Report Incident
        </button>
      </div>
    </aside>
  );
}
