import { useState, useMemo } from 'react';
import { useIncidentStore } from '../../store/incidentStore';
import IncidentCard from './IncidentCard';
import type { IncidentCategory, SeverityLevel } from '../../types';
import { formatCategory } from '../../utils/formatters';
import { NIGERIA_STATES, CATEGORY_COLORS, SEVERITY_COLORS } from '../../utils/nigeriaGeo';

const CATEGORIES: IncidentCategory[] = [
  'kidnapping','robbery','terrorism','protest',
  'scam','shooting','bombing','accident','flood','fire','cult_violence',
];
const SEVERITIES: SeverityLevel[] = ['critical','high','medium','low'];

const SEV_COLOR: Record<string,string> = {
  critical:'#EF2B3E', high:'#F97316', medium:'#F0A030', low:'#12B381',
};

export default function IncidentFeed() {
  const filteredIncidents = useIncidentStore(s => s.filteredIncidents());
  const filters           = useIncidentStore(s => s.filters);
  const setFilters        = useIncidentStore(s => s.setFilters);
  const resetFilters      = useIncidentStore(s => s.resetFilters);
  const loading           = useIncidentStore(s => s.loading);
  const openReportModal   = useIncidentStore(s => s.openReportModal);

  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy]           = useState<'recent'|'severity'|'confidence'>('recent');

  const sorted = useMemo(() => {
    return [...filteredIncidents].sort((a, b) => {
      if (sortBy === 'recent')
        return new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime();
      if (sortBy === 'severity') {
        const o: Record<string,number> = { critical:4, high:3, medium:2, low:1 };
        return (o[b.severity] ?? 0) - (o[a.severity] ?? 0);
      }
      return b.confidenceScore - a.confidenceScore;
    });
  }, [filteredIncidents, sortBy]);

  const activeFilterCount =
    filters.categories.length + filters.severities.length + filters.states.length +
    (filters.verifiedOnly ? 1 : 0) + (filters.searchQuery ? 1 : 0) +
    (filters.dateFrom ? 1 : 0) + (filters.dateTo ? 1 : 0);

  const toggleCategory = (cat: IncidentCategory) =>
    setFilters({ categories: filters.categories.includes(cat)
      ? filters.categories.filter(c => c !== cat)
      : [...filters.categories, cat] });

  const toggleSeverity = (sev: SeverityLevel) =>
    setFilters({ severities: filters.severities.includes(sev)
      ? filters.severities.filter(s => s !== sev)
      : [...filters.severities, sev] });

  return (
    <div className="flex flex-col h-full" style={{ background:'transparent' }}>

      {/* ── Header ── */}
      <div style={{ padding:'14px 14px 10px', borderBottom:'1px solid rgba(25,36,56,0.8)', flexShrink:0 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'10px' }}>
          <div>
            <span style={{ fontSize:'12px', fontWeight:700, color:'#EDF2F7', letterSpacing:'-0.01em' }}>
              Incident Feed
            </span>
            <span style={{ fontSize:'10px', color:'#4B5568', marginLeft:'8px' }}>
              {sorted.length.toLocaleString()} results
            </span>
          </div>
          <button onClick={openReportModal} className="btn-danger" style={{ padding:'4px 10px', fontSize:'11px', gap:'4px' }}>
            <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
              <path d="M4.5 1v7M1 4.5h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
            Report
          </button>
        </div>

        {/* Search */}
        <div style={{ position:'relative', marginBottom:'8px' }}>
          <svg style={{ position:'absolute', left:'10px', top:'50%', transform:'translateY(-50%)', color:'#4B5568', pointerEvents:'none' }}
            width="12" height="12" viewBox="0 0 12 12" fill="none">
            <circle cx="5" cy="5" r="3.5" stroke="currentColor" strokeWidth="1.3"/>
            <path d="M8 8l2.5 2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
          </svg>
          <input
            type="text"
            placeholder="Search incidents, locations…"
            value={filters.searchQuery}
            onChange={e => setFilters({ searchQuery: e.target.value })}
            className="ow-input"
            style={{ paddingLeft:'30px', fontSize:'12px' }}
          />
        </div>

        {/* Sort + Filter toggle */}
        <div style={{ display:'flex', alignItems:'center', gap:'6px' }}>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            className="ow-input"
            style={{ flex:1, fontSize:'11px', padding:'5px 8px', cursor:'pointer' }}
          >
            <option value="recent">Most Recent</option>
            <option value="severity">Highest Severity</option>
            <option value="confidence">Confidence</option>
          </select>

          <button
            onClick={() => setShowFilters(!showFilters)}
            style={{
              display:'flex', alignItems:'center', gap:'4px',
              padding:'5px 10px', borderRadius:'8px', fontSize:'11px', fontWeight:600,
              background: showFilters || activeFilterCount ? 'rgba(79,137,245,0.12)' : 'rgba(17,25,35,0.8)',
              border: showFilters || activeFilterCount ? '1px solid rgba(79,137,245,0.3)' : '1px solid rgba(25,36,56,0.9)',
              color: showFilters || activeFilterCount ? '#4F89F5' : '#94A3B8',
              transition:'all 0.15s', cursor:'pointer',
            }}
          >
            <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
              <path d="M1 2h9M3 5.5h5M5 9h1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
            Filters
            {activeFilterCount > 0 && (
              <span style={{
                background:'#4F89F5', color:'white', borderRadius:'99px',
                width:'16px', height:'16px', fontSize:'9px', fontWeight:800,
                display:'flex', alignItems:'center', justifyContent:'center',
              }}>{activeFilterCount}</span>
            )}
          </button>

          {activeFilterCount > 0 && (
            <button onClick={resetFilters} style={{
              padding:'5px 8px', borderRadius:'8px', fontSize:'10px',
              color:'#64748B', background:'rgba(17,25,35,0.5)',
              border:'1px solid rgba(25,36,56,0.8)',
              cursor:'pointer', transition:'color 0.15s',
            }}>✕ Clear</button>
          )}
        </div>

        {/* ── Filter panel ── */}
        {showFilters && (
          <div className="animate-fade-in" style={{
            marginTop:'10px', paddingTop:'10px',
            borderTop:'1px solid rgba(25,36,56,0.8)',
          }}>

            {/* Date range */}
            <div style={{ marginBottom:'10px' }}>
              <p style={{ fontSize:'9px', color:'#4B5568', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:'6px' }}>
                Date Range
              </p>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'6px' }}>
                <div>
                  <label style={{ fontSize:'9px', color:'#64748B', display:'block', marginBottom:'3px' }}>From</label>
                  <input type="date" value={filters.dateFrom ?? ''}
                    onChange={e => setFilters({ dateFrom: e.target.value || undefined })}
                    className="ow-input" style={{ fontSize:'11px', padding:'5px 8px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize:'9px', color:'#64748B', display:'block', marginBottom:'3px' }}>To</label>
                  <input type="date" value={filters.dateTo ?? ''}
                    onChange={e => setFilters({ dateTo: e.target.value || undefined })}
                    className="ow-input" style={{ fontSize:'11px', padding:'5px 8px' }}
                  />
                </div>
              </div>
            </div>

            {/* Category chips */}
            <div style={{ marginBottom:'10px' }}>
              <p style={{ fontSize:'9px', color:'#4B5568', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:'6px' }}>
                Category
              </p>
              <div style={{ display:'flex', flexWrap:'wrap', gap:'4px' }}>
                {CATEGORIES.map(cat => {
                  const on  = filters.categories.includes(cat);
                  const col = CATEGORY_COLORS[cat] ?? '#6B7280';
                  return (
                    <button key={cat} onClick={() => toggleCategory(cat)} style={{
                      fontSize:'10px', fontWeight:600, padding:'3px 7px', borderRadius:'5px',
                      background: on ? `${col}20` : 'rgba(17,25,35,0.7)',
                      border: on ? `1px solid ${col}40` : '1px solid rgba(25,36,56,0.8)',
                      color: on ? col : '#64748B',
                      cursor:'pointer', transition:'all 0.15s',
                    }}>
                      {formatCategory(cat)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Severity chips */}
            <div style={{ marginBottom:'10px' }}>
              <p style={{ fontSize:'9px', color:'#4B5568', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:'6px' }}>
                Severity
              </p>
              <div style={{ display:'flex', gap:'4px' }}>
                {SEVERITIES.map(sev => {
                  const on  = filters.severities.includes(sev);
                  const col = SEV_COLOR[sev];
                  return (
                    <button key={sev} onClick={() => toggleSeverity(sev)} style={{
                      fontSize:'10px', fontWeight:600, padding:'3px 8px', borderRadius:'5px',
                      background: on ? `${col}18` : 'rgba(17,25,35,0.7)',
                      border: on ? `1px solid ${col}35` : '1px solid rgba(25,36,56,0.8)',
                      color: on ? col : '#64748B',
                      cursor:'pointer', transition:'all 0.15s', textTransform:'capitalize',
                    }}>
                      {sev}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* State selector */}
            <div style={{ marginBottom:'8px' }}>
              <p style={{ fontSize:'9px', color:'#4B5568', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:'6px' }}>
                State
              </p>
              <select multiple value={filters.states}
                onChange={e => setFilters({ states: Array.from(e.target.selectedOptions, o => o.value) })}
                className="ow-input"
                style={{ height:'72px', fontSize:'11px', padding:'4px 8px' }}
              >
                {NIGERIA_STATES.map(s => (
                  <option key={s} value={s} style={{ background:'#0E1520', color:'#EDF2F7' }}>{s}</option>
                ))}
              </select>
            </div>

            {/* Verified toggle */}
            <label style={{ display:'flex', alignItems:'center', gap:'8px', cursor:'pointer' }}>
              <div
                onClick={() => setFilters({ verifiedOnly: !filters.verifiedOnly })}
                style={{
                  width:'32px', height:'17px', borderRadius:'99px', cursor:'pointer',
                  background: filters.verifiedOnly ? '#4F89F5' : 'rgba(25,36,56,0.9)',
                  border: `1px solid ${filters.verifiedOnly ? 'rgba(79,137,245,0.4)' : 'rgba(37,58,85,0.6)'}`,
                  position:'relative', transition:'background 0.2s',
                }}
              >
                <span style={{
                  position:'absolute', top:'2px',
                  left: filters.verifiedOnly ? 'calc(100% - 15px)' : '2px',
                  width:'11px', height:'11px', borderRadius:'50%',
                  background:'white', transition:'left 0.2s',
                  boxShadow:'0 1px 3px rgba(0,0,0,0.4)',
                }} />
              </div>
              <span style={{ fontSize:'11px', color:'#94A3B8' }}>Verified only</span>
            </label>
          </div>
        )}
      </div>

      {/* ── Incident list ── */}
      <div className="flex-1 overflow-y-auto scrollbar-thin" style={{ padding:'10px 10px', gap:'6px', display:'flex', flexDirection:'column' }}>
        {loading && (
          <div style={{ display:'flex', justifyContent:'center', alignItems:'center', padding:'48px 0' }}>
            <div style={{
              width:'24px', height:'24px', borderRadius:'50%',
              border:'2px solid rgba(79,137,245,0.2)',
              borderTop:'2px solid #4F89F5',
              animation:'spin 0.8s linear infinite',
            }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          </div>
        )}

        {!loading && sorted.length === 0 && (
          <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'48px 16px', textAlign:'center' }}>
            <div style={{ fontSize:'28px', marginBottom:'10px' }}>🔍</div>
            <p style={{ fontSize:'12px', color:'#4B5568', marginBottom:'8px' }}>No incidents match your filters</p>
            <button onClick={resetFilters} style={{ fontSize:'11px', color:'#4F89F5', cursor:'pointer', background:'none', border:'none' }}>
              Clear all filters
            </button>
          </div>
        )}

        {sorted.map(inc => (
          <IncidentCard key={inc.id} incident={inc} />
        ))}
      </div>
    </div>
  );
}
