import { useState } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import type { Incident, IncidentStatus } from '../../types';
import { timeAgo, formatCategory, formatSeverity } from '../../utils/formatters';
import { CATEGORY_COLORS, SEVERITY_COLORS } from '../../utils/nigeriaGeo';
import { updateIncidentStatus } from '../../api/incidents';

interface Props { incident: Incident; compact?: boolean; }

const SEV_BG: Record<string, string> = {
  critical: 'rgba(239,43,62,0.12)',
  high:     'rgba(249,115,22,0.12)',
  medium:   'rgba(240,160,48,0.12)',
  low:      'rgba(18,179,129,0.12)',
};
const SEV_BORDER: Record<string, string> = {
  critical: 'rgba(239,43,62,0.3)',
  high:     'rgba(249,115,22,0.3)',
  medium:   'rgba(240,160,48,0.3)',
  low:      'rgba(18,179,129,0.3)',
};
const SEV_TEXT: Record<string, string> = {
  critical: '#EF2B3E', high: '#F97316', medium: '#F0A030', low: '#12B381',
};

const STATUS_CONFIG: Record<IncidentStatus, { label: string; color: string; bg: string }> = {
  breaking:    { label: 'Breaking',    color: '#EF2B3E', bg: 'rgba(239,43,62,0.12)' },
  developing:  { label: 'Developing',  color: '#F0A030', bg: 'rgba(240,160,48,0.12)' },
  confirmed:   { label: 'Confirmed',   color: '#4F89F5', bg: 'rgba(79,137,245,0.12)' },
  resolved:    { label: 'Resolved',    color: '#12B381', bg: 'rgba(18,179,129,0.12)' },
  false_alarm: { label: 'False Alarm', color: '#6B7280', bg: 'rgba(107,114,128,0.12)' },
};

const STATUS_CYCLE: IncidentStatus[] = ['breaking', 'developing', 'confirmed', 'resolved', 'false_alarm'];

export default function IncidentCard({ incident, compact }: Props) {
  const selectIncident   = useIncidentStore(s => s.selectIncident);
  const updateIncident   = useIncidentStore(s => s.updateIncident);
  const selectedIncident = useIncidentStore(s => s.selectedIncident);
  const isSelected       = selectedIncident?.id === incident.id;
  const accentColor      = CATEGORY_COLORS[incident.category] ?? '#6B7280';

  const [statusLoading, setStatusLoading] = useState(false);

  const currentStatus: IncidentStatus = incident.status ?? 'breaking';
  const statusCfg = STATUS_CONFIG[currentStatus];

  const handleStatusToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (statusLoading) return;
    const currentIdx = STATUS_CYCLE.indexOf(currentStatus);
    const nextStatus = STATUS_CYCLE[(currentIdx + 1) % STATUS_CYCLE.length];
    setStatusLoading(true);
    try {
      await updateIncidentStatus(incident.id, nextStatus);
      updateIncident({ ...incident, status: nextStatus });
    } catch {}
    setStatusLoading(false);
  };

  return (
    <button
      onClick={() => selectIncident(isSelected ? null : incident)}
      className="w-full text-left group"
      style={{
        borderRadius: '10px',
        border: isSelected ? `1px solid rgba(79,137,245,0.45)` : '1px solid rgba(25,36,56,0.8)',
        background: isSelected ? 'rgba(79,137,245,0.06)' : 'rgba(11,16,24,0.8)',
        overflow: 'hidden',
        transition: 'border-color 0.15s, background 0.15s, box-shadow 0.15s',
        boxShadow: isSelected ? '0 4px 20px rgba(79,137,245,0.1)' : undefined,
        display: 'block',
        width: '100%',
      }}
      onMouseEnter={e => {
        if (!isSelected) {
          (e.currentTarget as HTMLElement).style.borderColor = 'rgba(37,58,85,0.9)';
          (e.currentTarget as HTMLElement).style.background = 'rgba(17,25,35,0.9)';
        }
      }}
      onMouseLeave={e => {
        if (!isSelected) {
          (e.currentTarget as HTMLElement).style.borderColor = 'rgba(25,36,56,0.8)';
          (e.currentTarget as HTMLElement).style.background = 'rgba(11,16,24,0.8)';
        }
      }}
    >
      {/* Top accent bar */}
      <div style={{ height: '2px', background: `linear-gradient(90deg, ${accentColor} 0%, transparent 100%)` }} />

      <div style={{ padding: compact ? '10px 12px' : '12px 14px' }}>
        {/* Badges row */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'6px', marginBottom:'8px' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'5px', flexWrap:'wrap' }}>
            {/* Category */}
            <span style={{
              fontSize:'9px', fontWeight:600, padding:'2px 6px', borderRadius:'5px',
              background:`${accentColor}18`, color: accentColor,
              border:`1px solid ${accentColor}30`, textTransform:'uppercase', letterSpacing:'0.04em',
            }}>
              {formatCategory(incident.category)}
            </span>
            {/* Severity */}
            <span style={{
              fontSize:'9px', fontWeight:700, padding:'2px 6px', borderRadius:'5px',
              background: SEV_BG[incident.severity],
              color: SEV_TEXT[incident.severity],
              border: `1px solid ${SEV_BORDER[incident.severity]}`,
              textTransform:'uppercase', letterSpacing:'0.04em',
            }}>
              {formatSeverity(incident.severity)}
            </span>
            {/* Status badge */}
            <span
              onClick={handleStatusToggle}
              style={{
                fontSize:'9px', fontWeight:600, padding:'2px 6px', borderRadius:'5px',
                background: statusCfg.bg, color: statusCfg.color,
                border: `1px solid ${statusCfg.color}30`,
                textTransform:'uppercase', letterSpacing:'0.04em',
                cursor: 'pointer', opacity: statusLoading ? 0.5 : 1,
              }}
              title="Click to change status"
            >
              {statusCfg.label}
            </span>
          </div>
          <span style={{ fontSize:'10px', color:'#4B5568', fontWeight:500, flexShrink:0, whiteSpace:'nowrap' }}>
            {timeAgo(incident.occurredAt)}
          </span>
        </div>

        {/* Title */}
        <p style={{
          fontSize: '12.5px', fontWeight: 600, color: '#EDF2F7',
          lineHeight: '1.45', marginBottom: '6px',
          display:'-webkit-box', WebkitLineClamp: compact ? 2 : 3,
          WebkitBoxOrient:'vertical', overflow:'hidden',
        }}>
          {incident.title}
        </p>

        {/* Summary */}
        {!compact && incident.summary && (
          <p style={{
            fontSize:'11.5px', color:'#64748B', lineHeight:'1.5', marginBottom:'8px',
            display:'-webkit-box', WebkitLineClamp: 2,
            WebkitBoxOrient:'vertical', overflow:'hidden',
          }}>
            {incident.summary}
          </p>
        )}

        {/* Footer */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'6px' }}>
          {/* Location */}
          <div style={{ display:'flex', alignItems:'center', gap:'4px', minWidth:0 }}>
            <span style={{ fontSize:'10px', color:'#4F89F5', flexShrink:0 }}>●</span>
            <span style={{ fontSize:'11px', color:'#64748B', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              {incident.location.lga ? `${incident.location.lga}, ` : ''}{incident.location.state}
            </span>
          </div>

          {/* Stats */}
          <div style={{ display:'flex', alignItems:'center', gap:'8px', flexShrink:0 }}>
            {(incident.fatalities ?? 0) > 0 && (
              <span style={{ fontSize:'10px', color:'#EF2B3E', fontWeight:600 }}>
                {incident.fatalities} KIA
              </span>
            )}
            <span style={{
              fontSize:'10px', fontWeight:600, fontFamily:'JetBrains Mono, monospace',
              color: incident.confidenceScore >= 0.8 ? '#12B381' :
                     incident.confidenceScore >= 0.6 ? '#F0A030' : '#F97316',
            }}>
              {Math.round(incident.confidenceScore * 100)}%
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}
