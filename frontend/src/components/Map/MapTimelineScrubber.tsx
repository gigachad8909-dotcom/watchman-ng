import { useState } from 'react';
import { useIncidentStore } from '../../store/incidentStore';

const PRESETS: { label: string; hours: number | null }[] = [
  { label: '24H', hours: 24 },
  { label: '48H', hours: 48 },
  { label: '7D',  hours: 168 },
  { label: '14D', hours: 336 },
  { label: '30D', hours: 720 },
  { label: 'ALL', hours: null },
];

const SLIDER_MAX = 720;

function hoursToLabel(hours: number): string {
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export default function MapTimelineScrubber() {
  const incidents          = useIncidentStore(s => s.incidents);
  const mapTimeWindowHours = useIncidentStore(s => s.mapTimeWindowHours);
  const setMapTimeWindow   = useIncidentStore(s => s.setMapTimeWindow);
  const [expanded, setExpanded] = useState(false);

  const sliderVal = mapTimeWindowHours === null ? SLIDER_MAX : Math.min(mapTimeWindowHours, SLIDER_MAX);
  const pct = (sliderVal / SLIDER_MAX) * 100;

  const visibleCount = mapTimeWindowHours === null
    ? incidents.length
    : incidents.filter(i => {
        const t = new Date(i.occurredAt).getTime();
        return t >= Date.now() - mapTimeWindowHours * 3_600_000;
      }).length;

  return (
    <div
      style={{ position: 'absolute', bottom: 58, left: '50%', transform: 'translateX(-50%)', zIndex: 898, pointerEvents: 'all', backdropFilter: 'blur(8px)', boxShadow: '0 4px 20px rgba(0,0,0,0.6)' }}
      className="bg-panel border border-border overflow-hidden transition-all duration-200"
    >
      <button
        onClick={() => setExpanded(v => !v)}
        className="flex items-center gap-3 px-3 py-1.5 w-full hover:bg-surface-hover transition-colors"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" className="text-muted-fg shrink-0">
          <path d={expanded ? "M2 7l3-3 3 3" : "M2 3l3 3 3-3"} stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <span className="mono text-[9px] uppercase tracking-widest text-muted-fg">Timeline</span>
        <span className="mono text-[10px] text-heading tabular-nums">
          {mapTimeWindowHours === null ? 'ALL' : hoursToLabel(mapTimeWindowHours)}
        </span>
        <span className="mono text-[9px] text-muted-fg">{visibleCount} events</span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 w-64">
          <div className="flex gap-1 mb-2">
            {PRESETS.map(p => (
              <button
                key={p.label}
                onClick={() => setMapTimeWindow(p.hours)}
                className={`flex-1 py-1 mono text-[9px] uppercase tracking-wider transition-colors ${
                  mapTimeWindowHours === p.hours
                    ? 'bg-primary text-background'
                    : 'text-muted-fg hover:text-heading border border-border'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <input
            type="range"
            min={1}
            max={SLIDER_MAX}
            value={sliderVal}
            onChange={e => {
              const v = Number(e.target.value);
              setMapTimeWindow(v >= SLIDER_MAX ? null : v);
            }}
            className="timeline-slider w-full"
            style={{ '--pct': `${pct}%` } as React.CSSProperties}
          />

          <div className="flex justify-between mt-1">
            <span className="mono text-[8px] text-muted-fg">1H</span>
            <span className="mono text-[8px] text-muted-fg">30D</span>
          </div>
        </div>
      )}
    </div>
  );
}
