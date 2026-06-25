import { useIncidentStore } from '../../store/incidentStore';
import { timeAgo } from '../../utils/formatters';

const SEV_COLOR: Record<string, string> = {
  critical: '#d94a2f', high: '#d68b3a', medium: '#c9a84c', low: '#6b8a5a',
};
const TIER: Record<string, string> = {
  critical: 'INSURGENCY', high: 'CRIME', medium: 'CIVIL', low: 'NATURE',
};

export default function BottomTicker() {
  const incidents = useIncidentStore(s => s.incidents);
  const selectIncident = useIncidentStore(s => s.selectIncident);
  const setViewport = useIncidentStore(s => s.setViewport);
  const items = incidents.filter(i => i.severity === 'critical' || i.severity === 'high');
  if (items.length === 0) return null;
  const loop = [...items, ...items];

  const handleClick = (id: string) => {
    const inc = incidents.find(i => i.id === id);
    if (inc) {
      selectIncident(inc);
      setViewport({ center: [inc.location.lat, inc.location.lng], zoom: 12 });
    }
  };

  return (
    <div className="w-full border-b border-border overflow-hidden py-2 flex items-center gap-4 bg-background">
      <span className="flex items-center gap-2 text-[10px] mono uppercase text-primary shrink-0 pl-4">
        <span className="w-1.5 h-1.5 bg-primary rounded-full animate-pulse-dot" /> LIVE FEED
      </span>
      <div className="flex-1 overflow-hidden">
        <div className="marquee-track">
          {loop.map((i, idx) => {
            const color = SEV_COLOR[i.severity] ?? '#6b6359';
            return (
              <button
                key={`${i.id}-${idx}`}
                onClick={() => handleClick(i.id)}
                className="inline-flex items-center gap-2 px-6 text-[11px] mono uppercase tracking-wide text-muted-fg hover:text-heading transition-colors cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
                <span className="text-body">[{i.location.state.toUpperCase()}]</span>
                <span className="text-heading">{i.title}</span>
                <span className="text-muted-fg">· {TIER[i.severity]} · {timeAgo(i.occurredAt)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
