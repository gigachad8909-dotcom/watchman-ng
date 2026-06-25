import { useState, useMemo } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import { formatCategory } from '../../utils/formatters';
import DailyBrief from '../DailyBrief/DailyBrief';

export default function MapBriefPill() {
  const incidents = useIncidentStore(s => s.incidents);
  const dailyBrief = useIncidentStore(s => s.dailyBrief);
  const [briefOpen, setBriefOpen] = useState(false);

  const stats = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const startMs = new Date(todayStr + 'T00:00:00+01:00').getTime();
    const today = incidents.filter(i => new Date(i.occurredAt).getTime() >= startMs);
    const kia = today.reduce((s, i) => s + (i.fatalities ?? 0), 0);
    const stateMap: Record<string, number> = {};
    const catMap: Record<string, number> = {};
    for (const i of today) {
      stateMap[i.location.state] = (stateMap[i.location.state] ?? 0) + 1;
      catMap[i.category] = (catMap[i.category] ?? 0) + 1;
    }
    const topState = Object.entries(stateMap).sort(([,a],[,b]) => b-a)[0]?.[0] ?? null;
    const topCat   = Object.entries(catMap).sort(([,a],[,b]) => b-a)[0] ?? null;
    const states   = Object.keys(stateMap).length;
    return { count: today.length, kia, topState, topCat, states };
  }, [incidents]);

  const critCount = incidents.filter(i => i.severity === 'critical').length;
  const threatLevel = dailyBrief?.threatLevel?.level ??
    (critCount > 5 ? 'high' : critCount > 2 ? 'elevated' : 'guarded');
  const threatColor = { extreme: '#d94a2f', high: '#d68b3a', elevated: '#c9a84c', guarded: '#3b82f6', low: '#6b8a5a' }[threatLevel] ?? '#c9a84c';

  return (
    <>
      <div style={{ position: 'absolute', bottom: 14, left: '50%', transform: 'translateX(-50%)', zIndex: 899, pointerEvents: 'all' }}>
        <button
          onClick={() => setBriefOpen(v => !v)}
          className="group flex items-center gap-0 bg-panel border border-border hover:border-primary/60 transition-colors overflow-hidden"
          style={{ minWidth: 420, backdropFilter: 'blur(12px)', boxShadow: '0 4px 20px rgba(0,0,0,0.7)' }}
        >
          {/* Brand + threat */}
          <div className="flex items-center gap-2 px-3 py-2 border-r border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-sev-low animate-pulse-dot" />
            <span className="mono text-[9px] font-bold text-heading tracking-[0.08em] uppercase">The Watchman</span>
            <span
              className="mono text-[9px] font-bold px-1.5 py-0.5 uppercase tracking-wider"
              style={{ color: threatColor, background: `${threatColor}18`, border: `1px solid ${threatColor}40` }}
            >
              {threatLevel.toUpperCase()}
            </span>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-3 px-3 py-2 border-r border-border">
            <span className="mono text-[9px]">
              <span className="text-heading font-bold">{stats.count}</span>
              <span className="text-muted-fg"> incidents</span>
            </span>
            {stats.kia > 0 && (
              <span className="mono text-[9px]">
                <span className="text-sev-critical font-bold">{stats.kia}</span>
                <span className="text-muted-fg"> KIA</span>
              </span>
            )}
            <span className="mono text-[9px]">
              <span className="text-primary font-bold">{stats.states}</span>
              <span className="text-muted-fg"> states</span>
            </span>
          </div>

          {/* Top threat + chevron */}
          <div className="flex items-center gap-2 px-3 py-2">
            {stats.topState && (
              <span className="mono text-[9px] text-muted-fg">
                <span className="text-sev-high">⚠</span> {stats.topState}
              </span>
            )}
            {stats.topCat && (
              <span className="mono text-[9px] text-muted-fg">
                {formatCategory(stats.topCat[0] as any)} ({stats.topCat[1]})
              </span>
            )}
            <svg width="9" height="9" viewBox="0 0 9 9" fill="none" className="text-muted-fg group-hover:text-primary transition-colors">
              <path d={briefOpen ? "M1.5 6l3-3 3 3" : "M1.5 3l3 3 3-3"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </button>
      </div>

      {briefOpen && <DailyBrief onClose={() => setBriefOpen(false)} />}
    </>
  );
}
