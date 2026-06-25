import { useEffect, useState, useCallback } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import { format } from 'date-fns';

const THREAT_COLORS: Record<string, string> = {
  extreme:  'text-sev-critical',
  high:     'text-sev-high',
  elevated: 'text-sev-medium',
  guarded:  'text-blue-400',
  low:      'text-sev-low',
};

export default function Header() {
  const incidents        = useIncidentStore(s => s.incidents);
  const dailyBrief       = useIncidentStore(s => s.dailyBrief);
  const openReportModal  = useIncidentStore(s => s.openReportModal);
  const toggleAlertPanel = useIncidentStore(s => s.toggleAlertPanel);
  const unreadCount      = useIncidentStore(s => s.unreadAlertCount);
  const setFilters       = useIncidentStore(s => s.setFilters);
  const filters          = useIncidentStore(s => s.filters);
  const toggleSidebar    = useIncidentStore(s => s.toggleSidebar);

  const [now, setNow] = useState(new Date());
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState(filters.searchQuery);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setFilters({ searchQuery: searchValue }), 300);
    return () => clearTimeout(timer);
  }, [searchValue, setFilters]);

  const filteredIncidents = useIncidentStore(s => s.filteredIncidents)();
  const totalKIA = filteredIncidents.reduce((s, i) => s + (i.fatalities ?? 0), 0);
  const totalWIA = filteredIncidents.reduce((s, i) => s + (i.injuries ?? 0), 0);

  const threat      = dailyBrief?.threatLevel;
  const threatLevel = threat?.level ?? (
    incidents.filter(i => i.severity === 'critical').length > 5 ? 'high' :
    incidents.filter(i => i.severity === 'critical').length > 2 ? 'elevated' : 'guarded'
  );
  const threatScore = threat?.score ?? Math.min(99, Math.round(
    (incidents.filter(i => i.severity === 'critical').length * 8) +
    (incidents.filter(i => i.severity === 'high').length * 3)
  ));
  const tc = THREAT_COLORS[threatLevel] ?? 'text-blue-400';

  const timeStr = format(now, 'HH:mm:ss');
  const dateStr = format(now, "EEE, dd MMM yyyy").toUpperCase();

  const handleSearchToggle = useCallback(() => {
    setSearchOpen(prev => !prev);
    if (searchOpen) { setSearchValue(''); setFilters({ searchQuery: '' }); }
  }, [searchOpen, setFilters]);

  return (
    <header className="flex-shrink-0 border-b border-border bg-background z-50">
      <div className="flex items-end justify-between px-4 md:px-6 py-4 gap-4">
        {/* Left: logo + meta */}
        <div className="flex items-end gap-3 md:gap-6 min-w-0">
          <button
            onClick={toggleSidebar}
            className="md:hidden text-body hover:text-heading"
            aria-label="Toggle sidebar"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M2 4.5h14M2 9h14M2 13.5h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>

          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] mono uppercase tracking-[0.2em] text-muted-fg leading-none">Intelligence Console</span>
            <h1 className="text-heading text-xl md:text-2xl font-bold tracking-tighter uppercase mono shrink-0">
              The <span className="text-primary">Watchman</span>
            </h1>
          </div>

          <div className="hidden md:flex gap-4 items-end">
            <Field label="Lagos Time">
              <span className="text-sm mono text-primary tabular-nums min-w-[68px] inline-block">{timeStr}</span>
            </Field>
            <div className="h-6 w-px bg-border" />
            <Field label="Threat Level">
              <span className={`text-sm mono uppercase inline-flex items-center gap-1.5 ${tc}`}>
                <span className="w-1.5 h-1.5 rounded-full animate-pulse-dot" style={{ background: 'currentColor' }} />
                {threatLevel} · {threatScore}
              </span>
            </Field>
            <div className="h-6 w-px bg-border" />
            <Field label="KIA / WIA 24h">
              <div className="flex gap-2 text-base mono text-heading tabular-nums">
                <span className={totalKIA > 0 ? 'text-sev-critical' : ''}>{totalKIA}</span>
                <span className="text-muted-fg">/</span>
                <span className={totalWIA > 0 ? 'text-sev-high' : ''}>{totalWIA}</span>
              </div>
            </Field>
            <div className="h-6 w-px bg-border" />
            <Field label="Date">
              <span className="text-sm mono text-body">{dateStr}</span>
            </Field>
          </div>
        </div>

        {/* Right: search + alerts + report */}
        <div className="flex gap-2 md:gap-4 items-end shrink-0">
          <div className="hidden md:block relative">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-fg">
              <circle cx="5" cy="5" r="3.5" stroke="currentColor" strokeWidth="1.2" />
              <path d="M8 8l2.5 2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
            <input
              value={searchValue}
              onChange={e => setSearchValue(e.target.value)}
              placeholder="SEARCH INTEL…"
              className="bg-panel border border-border pl-8 pr-3 py-1.5 text-[11px] mono tracking-wider text-heading placeholder:text-muted-fg focus:outline-none focus:border-primary uppercase w-52"
            />
          </div>

          <button onClick={handleSearchToggle} className="md:hidden text-body hover:text-heading">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.3" />
              <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          </button>

          <button
            onClick={toggleAlertPanel}
            className={`relative px-3 py-2 border mono text-[10px] uppercase tracking-widest hidden sm:inline-flex items-center gap-2 transition-colors ${
              unreadCount > 0
                ? 'border-sev-critical/40 bg-sev-critical/5 text-sev-critical'
                : 'border-border text-body hover:border-primary hover:text-primary'
            }`}
          >
            Alerts
            {unreadCount > 0 && (
              <span className="text-sev-critical font-bold">{unreadCount > 9 ? '9+' : unreadCount}</span>
            )}
          </button>

          <button
            onClick={openReportModal}
            className="px-3 md:px-4 py-2 border border-primary bg-primary/5 text-primary text-[10px] md:text-xs mono uppercase tracking-widest hover:bg-primary hover:text-background transition-colors"
          >
            <span className="hidden md:inline">Report Incident</span>
            <span className="md:hidden">+</span>
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="md:hidden px-4 pb-3">
          <input
            autoFocus
            value={searchValue}
            onChange={e => setSearchValue(e.target.value)}
            placeholder="SEARCH INTEL…"
            className="w-full bg-panel border border-border px-3 py-2 text-xs mono tracking-wider text-heading placeholder:text-muted-fg focus:outline-none focus:border-primary uppercase"
          />
        </div>
      )}
    </header>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] uppercase mono text-muted-fg leading-none tracking-wider">{label}</span>
      {children}
    </div>
  );
}
