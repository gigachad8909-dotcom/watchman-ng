import { useState, useEffect } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import { fetchDailyBrief } from '../../api/incidents';
import { formatCategory, timeAgo } from '../../utils/formatters';
import type { DailyBrief as DailyBriefType } from '../../types';

const RANGES = ['today', 'yesterday', '7d', '14d', '30d'] as const;
type Range = typeof RANGES[number];
const RANGE_LABELS: Record<Range, string> = { today: 'Today', yesterday: 'Yesterday', '7d': '7d', '14d': '14d', '30d': '30d' };

const THREAT_COLOR: Record<string, string> = {
  extreme:  '#d94a2f', high: '#d68b3a', elevated: '#c9a84c', guarded: '#3b82f6', low: '#6b8a5a',
};

export default function DailyBrief({ onClose }: { onClose: () => void }) {
  const incidents   = useIncidentStore(s => s.incidents);
  const storedBrief = useIncidentStore(s => s.dailyBrief);
  const setDailyBrief = useIncidentStore(s => s.setDailyBrief);
  const selectIncident = useIncidentStore(s => s.selectIncident);
  const setViewport    = useIncidentStore(s => s.setViewport);

  const [range, setRange] = useState<Range>('today');
  const [brief, setBrief] = useState<DailyBriefType | null>(storedBrief);
  const [loading, setLoading] = useState(!storedBrief);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchDailyBrief(range)
      .then(b => { if (!cancelled && b) { setBrief(b); setDailyBrief(b); } })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [range, setDailyBrief]);

  // Fallback: derive from incidents if no brief
  const breakdown = brief?.incidentBreakdown ?? (() => {
    const m: Record<string, number> = {};
    for (const i of incidents) m[i.category] = (m[i.category] ?? 0) + 1;
    return m as any;
  })();
  const maxCount = Math.max(1, ...Object.values(breakdown).map(Number));

  const hotspots = brief?.hotspots ?? (() => {
    const m: Record<string, number> = {};
    for (const i of incidents) m[i.location.state] = (m[i.location.state] ?? 0) + 1;
    return Object.entries(m).sort(([,a],[,b]) => b-a).slice(0,5).map(([s]) => s);
  })();

  const notable = brief?.notableIncidents ?? incidents.filter(i => i.severity === 'critical').slice(0, 4).map(i => ({
    title: i.title, state: i.location.state, category: i.category,
    severity: i.severity, detail: i.summary, fatalities: i.fatalities ?? 0, injuries: i.injuries ?? 0,
  }));

  const threatLevel = brief?.threatLevel?.level ?? 'elevated';
  const threatScore = brief?.threatLevel?.score ?? 0;
  const threatColor = THREAT_COLOR[threatLevel] ?? '#c9a84c';
  const headline    = brief?.headline ?? 'Intelligence summary unavailable — connect to backend for live data.';
  const summary     = brief?.summary ?? '';
  const keyDev      = brief?.keyDevelopments ?? [];
  const advisories  = brief?.advisories ?? [];

  const handleNotableClick = (state: string, category: string) => {
    const inc = incidents.find(i => i.location.state === state && i.category === category);
    if (inc) {
      selectIncident(inc);
      setViewport({ center: [inc.location.lat, inc.location.lng], zoom: 12 });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1200] flex items-end md:items-center justify-center p-0 md:p-6 animate-fade-in">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full md:max-w-3xl h-[100dvh] md:h-auto md:max-h-[90vh] bg-panel border border-border flex flex-col overflow-hidden shadow-panel">
        {/* Header */}
        <header className="px-5 py-4 border-b border-border flex items-start gap-4 shrink-0">
          <div className="flex-1">
            <div className="mono text-[9px] tracking-[0.25em] uppercase text-muted-fg mb-1">
              Intelligence Brief · {new Date().toUTCString().slice(0, 16).toUpperCase()}
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <span
                className="inline-flex items-center gap-1.5 mono text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 border"
                style={{ color: threatColor, borderColor: `${threatColor}55`, background: `${threatColor}15` }}
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse-dot" style={{ background: threatColor }} />
                {threatLevel.toUpperCase()} · {threatScore}
              </span>
              {brief?.threatLevel?.trend === 'rising' && (
                <span className="mono text-[10px] text-sev-high">↑ Rising</span>
              )}
              {brief?.threatLevel?.trend === 'falling' && (
                <span className="mono text-[10px] text-sev-low">↓ Falling</span>
              )}
            </div>
          </div>
          <button onClick={onClose} className="text-muted-fg hover:text-heading transition-colors">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </button>
        </header>

        {/* Range + export */}
        <div className="px-5 pt-3 pb-2 flex items-center gap-1 border-b border-border overflow-x-auto scroll-thin shrink-0">
          {RANGES.map(r => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`mono text-[10px] tracking-widest uppercase px-2.5 py-1 transition-colors ${
                range === r ? 'bg-primary text-background' : 'text-muted-fg hover:text-heading'
              }`}
            >
              {RANGE_LABELS[r]}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <a
              href="/api/export?format=pdf"
              target="_blank"
              className="inline-flex items-center gap-1 mono text-[10px] uppercase tracking-wider text-body hover:text-heading border border-border bg-surface hover:bg-surface-hover px-2 py-1 transition-colors"
            >
              PDF
            </a>
            <a
              href="/api/export?format=docx"
              target="_blank"
              className="inline-flex items-center gap-1 mono text-[10px] uppercase tracking-wider text-body hover:text-heading border border-border bg-surface hover:bg-surface-hover px-2 py-1 transition-colors"
            >
              DOCX
            </a>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto scroll-thin p-5 space-y-5">
          {loading ? (
            <div className="space-y-3">
              {[80, 100, 60, 90, 70].map((w, i) => (
                <div key={i} className="h-4 skeleton" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : (
            <>
              {/* Headline + summary */}
              <div>
                <h2 className="text-heading text-xl md:text-2xl font-bold leading-tight">{headline}</h2>
                {summary && (
                  <p className="text-body text-sm mt-3 leading-relaxed border-l border-primary pl-4 italic">
                    {summary}
                  </p>
                )}
              </div>

              {/* Hotspots */}
              {hotspots.length > 0 && (
                <Block label="Hotspot States">
                  <div className="flex flex-wrap gap-1.5">
                    {hotspots.map(s => (
                      <span key={s} className="mono text-[10px] tracking-wider uppercase px-2 py-1 bg-sev-critical/15 text-sev-critical border border-sev-critical/30">
                        {s}
                      </span>
                    ))}
                  </div>
                </Block>
              )}

              {/* Key developments */}
              {keyDev.length > 0 && (
                <Block label="Key Developments">
                  <ul className="text-sm text-body space-y-1.5">
                    {keyDev.map((d, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-primary mono shrink-0">›</span>
                        {d}
                      </li>
                    ))}
                  </ul>
                </Block>
              )}

              {/* Incident breakdown */}
              <Block label="Incident Breakdown">
                <div className="space-y-1.5">
                  {Object.entries(breakdown).sort(([,a],[,b]) => Number(b)-Number(a)).map(([cat, n]) => (
                    <div key={cat} className="flex items-center gap-2">
                      <span className="w-24 mono text-[10px] tracking-wider uppercase text-muted-fg shrink-0">
                        {formatCategory(cat as any)}
                      </span>
                      <div className="flex-1 h-2 bg-surface overflow-hidden">
                        <div className="h-full" style={{ width: `${(Number(n) / maxCount) * 100}%`, background: '#c9a84c' }} />
                      </div>
                      <span className="mono text-[10px] tabular-nums text-heading w-6 text-right">{String(n)}</span>
                    </div>
                  ))}
                </div>
              </Block>

              {/* Notable incidents */}
              {notable.length > 0 && (
                <Block label="Notable Incidents">
                  <div className="grid sm:grid-cols-2 gap-2">
                    {notable.map((i, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleNotableClick(i.state, i.category)}
                        className="text-left bg-surface hover:bg-surface-hover border border-border p-2.5 relative overflow-hidden transition-colors"
                      >
                        <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-sev-critical" />
                        <div className="mono text-[9px] tracking-wider uppercase mb-1 text-sev-high">
                          {formatCategory(i.category as any)} · {i.state}
                        </div>
                        <div className="text-xs text-heading line-clamp-2">{i.title}</div>
                        {(i.fatalities > 0 || i.injuries > 0) && (
                          <div className="mono text-[9px] text-muted-fg mt-1 flex gap-2">
                            {i.fatalities > 0 && <span className="text-sev-critical">{i.fatalities} KIA</span>}
                            {i.injuries > 0 && <span className="text-sev-high">{i.injuries} WIA</span>}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </Block>
              )}

              {/* Advisories */}
              {advisories.length > 0 && (
                <Block label="Advisories">
                  <div className="space-y-2">
                    {advisories.map((a, i) => (
                      <div key={i} className="bg-sev-high/10 border border-sev-high/30 p-3 text-xs text-body">
                        <span className="mono text-[10px] tracking-wider uppercase font-bold text-sev-high">CAUTION · </span>
                        {a}
                      </div>
                    ))}
                  </div>
                </Block>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mono text-[9px] tracking-[0.2em] uppercase text-muted-fg mb-2">{label}</h3>
      {children}
    </section>
  );
}
