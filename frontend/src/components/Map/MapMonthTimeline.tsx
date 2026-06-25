import { useMemo, useState } from 'react';
import { useIncidentStore } from '../../store/incidentStore';

function buildMonths(count: number) {
  const now = new Date();
  const months = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      label: d.toLocaleString('en', { month: 'short' }),
      full:  d.toLocaleString('en', { month: 'long' }),
      year:  d.getFullYear(),
      month: d.getMonth(),
    });
  }
  return months;
}

type Situation = 'no_data' | 'deteriorated' | 'conflict_risk' | 'unchanged' | 'improved' | 'live';

function assessMonth(
  count: number,
  prev: number | null,
  isCurrent: boolean,
): { situation: Situation; color: string; symbol: string; label: string } {
  if (count === 0 && !isCurrent) {
    return { situation: 'no_data', color: '#3A4E62', symbol: '–', label: 'No Data' };
  }
  if (isCurrent) {
    // Compare to last full month
    if (prev !== null && prev > 0 && count / prev < 0.7)
      return { situation: 'improved', color: '#22C55E', symbol: '↗', label: 'Improved Situation' };
    if (count > 60)
      return { situation: 'deteriorated', color: '#EF4444', symbol: '↘', label: 'Deteriorated Situation' };
    return { situation: 'live', color: '#22C55E', symbol: '↗', label: 'Improved Situation' };
  }
  if (prev === null) {
    // First month, classify by absolute count
    if (count > 80) return { situation: 'deteriorated', color: '#EF4444', symbol: '↘', label: 'Deteriorated Situation' };
    if (count > 40) return { situation: 'conflict_risk', color: '#F0A030', symbol: '⚡', label: 'Conflict Risk Alert' };
    if (count > 10) return { situation: 'unchanged',     color: '#F97316', symbol: '→', label: 'Unchanged Situation' };
    return { situation: 'improved', color: '#22C55E', symbol: '↗', label: 'Improved Situation' };
  }
  const pct = prev > 0 ? (count - prev) / prev : 0;
  if (pct > 0.25 || count > 80)   return { situation: 'deteriorated',  color: '#EF4444', symbol: '↘', label: 'Deteriorated Situation' };
  if (count > 40 || Math.abs(pct) < 0.1) {
    if (count > 50) return { situation: 'conflict_risk', color: '#F0A030', symbol: '⚡', label: 'Conflict Risk Alert' };
    return { situation: 'unchanged', color: '#F97316', symbol: '→', label: 'Unchanged Situation' };
  }
  if (pct < -0.15) return { situation: 'improved', color: '#22C55E', symbol: '↗', label: 'Improved Situation' };
  return { situation: 'unchanged', color: '#F97316', symbol: '→', label: 'Unchanged Situation' };
}

const MONTH_COUNT = 6;

export default function MapMonthTimeline() {
  const incidents = useIncidentStore(s => s.incidents);
  const [hovered, setHovered] = useState<number | null>(null);

  const months = useMemo(() => buildMonths(MONTH_COUNT), []);

  const counts = useMemo(() => {
    return months.map(m => {
      const start = new Date(m.year, m.month, 1).getTime();
      const end   = new Date(m.year, m.month + 1, 0, 23, 59, 59, 999).getTime();
      return incidents.filter(i => {
        const t = new Date(i.occurredAt).getTime();
        return t >= start && t <= end;
      }).length;
    });
  }, [incidents, months]);

  const assessments = useMemo(() => {
    return months.map((_, i) => {
      const count = counts[i];
      const prev  = i > 0 ? counts[i - 1] : null;
      const isCurrent = i === months.length - 1;
      return assessMonth(count, prev, isCurrent);
    });
  }, [counts, months]);

  // Segment color = destination dot color
  const segmentColors = assessments.slice(1).map(a =>
    a.situation === 'no_data' ? '#1A2840' : a.color
  );

  return (
    <div
      style={{
        position:  'absolute',
        top:       50,
        left:      '50%',
        transform: 'translateX(-50%)',
        zIndex:    950,
        pointerEvents: 'none',
      }}
    >
      <div style={{
        display:        'flex',
        alignItems:     'center',
        gap:            8,
        background:     'rgba(7,9,14,0.9)',
        backdropFilter: 'blur(14px)',
        border:         '1px solid rgba(25,40,65,0.85)',
        borderRadius:   99,
        boxShadow:      '0 4px 20px rgba(0,0,0,0.65)',
        padding:        '6px 14px',
        fontFamily:     '"IBM Plex Mono", monospace',
        whiteSpace:     'nowrap',
        pointerEvents:  'auto',
      }}>
        {/* Start month label */}
        <span style={{ fontSize: '8px', fontWeight: 700, color: '#3A4E62', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          {months[0].label}
        </span>

        {/* Dots + connecting line */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 28 }}>
          {/* Background segments */}
          <div style={{
            position: 'absolute',
            left: 10, right: 10,
            top: '50%', transform: 'translateY(-50%)',
            height: 2,
            display: 'flex',
            pointerEvents: 'none',
          }}>
            {segmentColors.map((color, i) => (
              <div key={i} style={{ flex: 1, height: '100%', background: color, opacity: 0.4 }} />
            ))}
          </div>

          {/* Month dots */}
          {months.map((m, i) => {
            const a = assessments[i];
            const count = counts[i];
            const isCurrent = i === months.length - 1;
            const isHovered = hovered === i;
            const noData = a.situation === 'no_data';

            return (
              <div
                key={i}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  position:       'relative',
                  width:          20, height: 20,
                  display:        'flex',
                  alignItems:     'center',
                  justifyContent: 'center',
                  flexShrink:     0,
                  cursor:         'default',
                  zIndex:         isHovered ? 10 : 1,
                }}
              >
                {/* Pulse ring for current live month */}
                {isCurrent && !noData && (
                  <div style={{
                    position:     'absolute',
                    width: 28, height: 28,
                    borderRadius: '50%',
                    background:   a.color,
                    opacity:      0.15,
                    animation:    'monthPing 2.2s cubic-bezier(0,0,0.2,1) infinite',
                  }} />
                )}

                {/* Dot */}
                <div style={{
                  position:       'absolute',
                  width: 20, height: 20,
                  borderRadius:   '50%',
                  background:     isHovered ? `${a.color}18` : 'rgba(7,9,14,0.95)',
                  border:         `1.5px ${noData ? 'dashed' : 'solid'} ${a.color}`,
                  opacity:        noData ? 0.45 : 1,
                  display:        'flex',
                  alignItems:     'center',
                  justifyContent: 'center',
                  transition:     'background 0.15s, transform 0.15s',
                  transform:      isHovered ? 'scale(1.2)' : 'scale(1)',
                }}>
                  <span style={{
                    fontSize: 10, fontWeight: 700,
                    color:    a.color,
                    opacity:  noData ? 0.5 : 1,
                    lineHeight: 1, userSelect: 'none',
                  }}>
                    {a.symbol}
                  </span>
                </div>

                {/* Tooltip */}
                {isHovered && (
                  <div style={{
                    position:       'absolute',
                    bottom:         '100%',
                    left:           '50%',
                    transform:      'translateX(-50%) translateY(-8px)',
                    background:     'rgba(7,9,14,0.97)',
                    border:         `1px solid ${a.color}55`,
                    borderRadius:   6,
                    padding:        '6px 10px',
                    whiteSpace:     'nowrap',
                    boxShadow:      `0 4px 20px rgba(0,0,0,0.8), 0 0 0 1px ${a.color}22`,
                    pointerEvents:  'none',
                    zIndex:         100,
                  }}>
                    {/* Arrow */}
                    <div style={{
                      position:     'absolute',
                      bottom:       -5,
                      left:         '50%',
                      width:        8, height: 8,
                      background:   'rgba(7,9,14,0.97)',
                      border:       `1px solid ${a.color}55`,
                      borderTop:    'none', borderLeft: 'none',
                      transform:    'translateX(-50%) rotate(45deg)',
                    }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                      <span style={{ fontSize: 11, color: a.color }}>{a.symbol}</span>
                      <span style={{ fontSize: '8.5px', fontWeight: 700, color: a.color, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                        {noData ? 'No Data' : a.label}
                      </span>
                    </div>
                    <div style={{ fontSize: '8px', color: '#4A5C70', letterSpacing: '0.05em' }}>
                      {m.full} {m.year}
                      {!noData && <span style={{ color: '#3A4E62' }}> · {count} incident{count !== 1 ? 's' : ''}</span>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* End month label */}
        <span style={{ fontSize: '8px', fontWeight: 700, color: '#3A4E62', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          {months[months.length - 1].label}
        </span>
      </div>

      <style>{`
        @keyframes monthPing {
          0%       { transform: scale(1);   opacity: 0.2; }
          75%,100% { transform: scale(1.9); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
