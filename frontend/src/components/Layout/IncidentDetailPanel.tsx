import { useMemo, useEffect } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import { formatCategory, timeAgo } from '../../utils/formatters';

const SEV_COLOR: Record<string, string> = {
  critical: '#d94a2f', high: '#d68b3a', medium: '#c9a84c', low: '#6b8a5a',
};
const CAT_COLOR: Record<string, string> = {
  kidnapping: '#d94a2f', robbery: '#d68b3a', terrorism: '#d94a2f', bombing: '#c9a84c',
  cult_violence: '#ec4899', shooting: '#d94a2f', protest: '#3b82f6', scam: '#8b5cf6',
  accident: '#d68b3a', flood: '#06b6d4', fire: '#ea580c', other: '#6b6359',
};

function confLabel(score: number): string {
  if (score >= 0.85) return 'CONFIRMED';
  if (score >= 0.65) return 'LIKELY';
  if (score >= 0.45) return 'POSSIBLE';
  return 'UNCONFIRMED';
}
function confColor(score: number): string {
  if (score >= 0.85) return '#6b8a5a';
  if (score >= 0.65) return '#3b82f6';
  if (score >= 0.45) return '#c9a84c';
  return '#6b6359';
}

export default function IncidentDetailPanel() {
  const incident       = useIncidentStore(s => s.selectedIncident);
  const selectIncident = useIncidentStore(s => s.selectIncident);
  const allIncidents   = useIncidentStore(s => s.incidents);

  useEffect(() => {
    if (!incident) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') selectIncident(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [incident, selectIncident]);

  const related = useMemo(() => {
    if (!incident) return [];
    const ms = new Date(incident.occurredAt).getTime();
    return allIncidents
      .filter(i =>
        i.id !== incident.id &&
        i.location.state === incident.location.state &&
        i.category === incident.category &&
        Math.abs(new Date(i.occurredAt).getTime() - ms) <= 72 * 3_600_000
      )
      .sort((a, b) => Math.abs(new Date(a.occurredAt).getTime() - ms) - Math.abs(new Date(b.occurredAt).getTime() - ms))
      .slice(0, 4);
  }, [incident, allIncidents]);

  if (!incident) return null;

  const sevColor = SEV_COLOR[incident.severity] ?? '#6b6359';
  const catColor = CAT_COLOR[incident.category] ?? '#6b6359';
  const confPct  = Math.round(incident.confidenceScore * 100);
  const conf     = confLabel(incident.confidenceScore);
  const cColor   = confColor(incident.confidenceScore);
  const kia      = incident.fatalities ?? 0;
  const wia      = incident.injuries ?? 0;

  return (
    <>
      <div
        className="fixed inset-0 z-[1250] bg-background/60 backdrop-blur-sm animate-fade-in md:bg-transparent md:backdrop-blur-0"
        onClick={() => selectIncident(null)}
      />
      <aside className="fixed top-0 right-0 bottom-0 z-[1300] w-full md:w-[420px] bg-panel border-l border-border flex flex-col animate-slide-in-r shadow-panel">
        {/* Top accent */}
        <div className="h-0.5 shrink-0" style={{ background: `linear-gradient(90deg, ${sevColor}, ${sevColor}20)` }} />

        {/* Header */}
        <header className="h-12 px-4 flex items-center justify-between border-b border-border shrink-0">
          <span className="mono text-[10px] tracking-[0.2em] uppercase text-muted-fg">Incident Detail</span>
          <button onClick={() => selectIncident(null)} className="text-muted-fg hover:text-heading transition-colors">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto scroll-thin">
          {/* Title block */}
          <div className="p-4 border-b border-border">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="mono text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5"
                style={{ color: catColor, background: `${catColor}18`, border: `1px solid ${catColor}40` }}>
                {formatCategory(incident.category).toUpperCase()}
              </span>
              <span className="mono text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5"
                style={{ color: sevColor, background: `${sevColor}18`, border: `1px solid ${sevColor}40` }}>
                {incident.severity.toUpperCase()}
              </span>
              <span className="mono text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5 ml-auto"
                style={{ color: cColor, background: `${cColor}18`, border: `1px solid ${cColor}40` }}>
                {conf}
              </span>
              {incident.isVerified && (
                <span className="mono text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5 text-sev-low"
                  style={{ background: '#6b8a5a18', border: '1px solid #6b8a5a40' }}>
                  ✓ VERIFIED
                </span>
              )}
            </div>
            <h2 className="text-heading text-base leading-snug font-semibold">{incident.title}</h2>
            <div className="mt-3">
              <div className="flex items-center justify-between mono text-[10px] mb-1">
                <span className="text-muted-fg tracking-widest uppercase">Confidence</span>
                <span className="text-heading tabular-nums">{confPct}%</span>
              </div>
              <div className="h-1.5 bg-surface overflow-hidden">
                <div className="h-full transition-all" style={{ width: `${confPct}%`, background: catColor }} />
              </div>
            </div>
          </div>

          {/* Location */}
          <Section label="Location">
            <div className="flex items-start gap-2 text-xs">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="text-primary mt-0.5 shrink-0">
                <path d="M6 1C4.34 1 3 2.34 3 4c0 2.25 3 5 3 5s3-2.75 3-5c0-1.66-1.34-3-3-3z" stroke="currentColor" strokeWidth="1.2"/>
                <circle cx="6" cy="4" r="1" fill="currentColor"/>
              </svg>
              <div>
                <div className="text-heading">{incident.location.address}</div>
                <div className="mono text-[10px] text-muted-fg mt-0.5">
                  {incident.location.lga} LGA · {incident.location.state} STATE · {incident.location.lat.toFixed(3)}°N {incident.location.lng.toFixed(3)}°E
                </div>
              </div>
            </div>
          </Section>

          {/* Timeline */}
          <Section label="Timeline">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="mono text-[9px] tracking-widest uppercase text-muted-fg mb-1">Occurred</div>
                <div className="text-heading mono">{timeAgo(incident.occurredAt)}</div>
              </div>
              <div>
                <div className="mono text-[9px] tracking-widest uppercase text-muted-fg mb-1">Reported</div>
                <div className="text-heading mono">{timeAgo(incident.reportedAt)}</div>
              </div>
            </div>
          </Section>

          {/* Casualties */}
          <Section label="Casualties">
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-surface border border-border p-2.5">
                <div className="mono text-[9px] tracking-widest uppercase text-muted-fg">Fatalities</div>
                <div className="mono text-2xl tabular-nums font-bold mt-0.5 text-sev-critical">{kia.toString().padStart(2, '0')}</div>
              </div>
              <div className="bg-surface border border-border p-2.5">
                <div className="mono text-[9px] tracking-widest uppercase text-muted-fg">Injuries</div>
                <div className="mono text-2xl tabular-nums font-bold mt-0.5 text-sev-high">{wia.toString().padStart(2, '0')}</div>
              </div>
            </div>
          </Section>

          {/* Description */}
          <Section label="Description">
            <p className="text-xs text-body leading-relaxed">{incident.summary}</p>
          </Section>

          {/* Source */}
          <Section label="Source">
            <a
              href={incident.sourceUrl ?? '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between bg-surface border border-border px-3 py-2 hover:border-primary group transition-colors"
            >
              <div>
                <div className="text-heading text-xs font-medium">{incident.sourceName ?? incident.source}</div>
                <div className="mono text-[9px] text-muted-fg tracking-wider uppercase mt-0.5">
                  {incident.corroborationCount} corroborating sources
                </div>
              </div>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="text-muted-fg group-hover:text-primary transition-colors">
                <path d="M2 10L10 2M10 2H5M10 2v5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </a>
          </Section>

          {/* Related */}
          {related.length > 0 && (
            <Section label={`Related — ${incident.location.state} / 72h`}>
              <div className="space-y-1.5">
                {related.map(r => (
                  <button
                    key={r.id}
                    onClick={() => selectIncident(r)}
                    className="w-full text-left bg-surface hover:bg-surface-hover border border-border px-2.5 py-2 flex items-start gap-2 transition-colors"
                  >
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" className="text-muted-fg mt-0.5 shrink-0">
                      <path d="M1 5h8M5 1l4 4-4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    <div className="min-w-0">
                      <div className="text-xs text-heading truncate">{r.title}</div>
                      <div className="mono text-[9px] text-muted-fg">{timeAgo(r.occurredAt)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </Section>
          )}
        </div>
      </aside>
    </>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="p-4 border-b border-border">
      <h3 className="mono text-[9px] tracking-[0.2em] uppercase text-muted-fg mb-2">{label}</h3>
      {children}
    </section>
  );
}
