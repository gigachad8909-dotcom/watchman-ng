import { useEffect, useRef, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useIncidentStore } from '../../store/incidentStore';
import { NIGERIA_CENTER, NIGERIA_BOUNDS, STATE_CENTROIDS, SEVERITY_COLORS } from '../../utils/nigeriaGeo';
import type { Incident } from '../../types';
import RouteAnalyzer from './RouteAnalyzer';
import EmergencyContacts from './EmergencyContacts';
import HotelSafety from './HotelSafety';
import RouteBriefModal from './RouteBriefModal';

const NIGERIA_ZOOM = 6;

export default function TacticalMap() {
  const mapRef      = useRef<L.Map | null>(null);
  const markersRef  = useRef<Map<string, L.Marker>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const routeMarkersRef = useRef<L.Marker[]>([]);

  const incidents        = useIncidentStore(s => s.incidents);
  const selectedIncident = useIncidentStore(s => s.selectedIncident);
  const selectIncident   = useIncidentStore(s => s.selectIncident);
  const viewport         = useIncidentStore(s => s.viewport);
  const setViewport      = useIncidentStore(s => s.setViewport);
  const mapTimeWindowHours = useIncidentStore(s => s.mapTimeWindowHours);
  const intelFeedOpen    = useIncidentStore(s => s.intelFeedOpen);
  const sidebarOpen      = useIncidentStore(s => s.sidebarOpen);

  // State for new features
  const [routeAnalyzerOpen, setRouteAnalyzerOpen] = useState(false);
  const [emergencyContactsOpen, setEmergencyContactsOpen] = useState(false);
  const [hotelSafetyOpen, setHotelSafetyOpen] = useState(false);
  const [routeData, setRouteData] = useState<any>(null);
  const [briefModalOpen, setBriefModalOpen] = useState(false);

  // Filter incidents by time window
  const visibleIncidents = useMemo(() => {
    if (mapTimeWindowHours === null) return incidents;
    const cutoff = Date.now() - mapTimeWindowHours * 3_600_000;
    return incidents.filter(i => new Date(i.occurredAt).getTime() >= cutoff);
  }, [incidents, mapTimeWindowHours]);

  // Init map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: NIGERIA_CENTER,
      zoom: NIGERIA_ZOOM,
      minZoom: 3,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
    });

    // Satellite basemap
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { attribution: 'Tiles © Esri', maxNativeZoom: 19 }
    ).addTo(map);

    // Labels overlay
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png',
      { opacity: 0.85, maxNativeZoom: 19 }
    ).addTo(map);

    // Zoom control top-right
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Attribution bottom-right
    L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map);

    // Home button
    const HomeControl = L.Control.extend({
      onAdd() {
        const btn = L.DomUtil.create('button', 'leaflet-bar leaflet-control');
        btn.innerHTML = `<a style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;background:#141414;color:#b8b1a3;border:none;cursor:pointer;font-size:14px;" title="Reset view">⌂</a>`;
        L.DomEvent.on(btn, 'click', (e) => {
          L.DomEvent.stopPropagation(e);
          map.flyTo(NIGERIA_CENTER, NIGERIA_ZOOM, { duration: 1.2 });
          selectIncident(null);
        });
        return btn;
      },
    });
    new HomeControl({ position: 'topright' }).addTo(map);

    map.on('moveend', () => {
      const c = map.getCenter();
      setViewport({ center: [c.lat, c.lng], zoom: map.getZoom() });
    });

    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  // Handle route visualization
  const handleRouteAnalyzed = (data: any) => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Clear existing route
    if (routeLayerRef.current) {
      routeLayerRef.current.remove();
    }
    routeMarkersRef.current.forEach(m => m.remove());
    routeMarkersRef.current = [];

    // Clear existing incident markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current.clear();

    // Draw route polyline
    const routeCoords = data.route.polyline.map((p: any) => [p.lat, p.lng]);
    const polyline = L.polyline(routeCoords, {
      color: data.risk.color,
      weight: 4,
      opacity: 0.7,
    }).addTo(map);
    routeLayerRef.current = polyline;

    // Add origin marker (green)
    const originMarker = L.marker([data.route.origin.lat, data.route.origin.lng], {
      icon: L.divIcon({
        className: '',
        html: `<div style="width:16px;height:16px;background:#22c55e;border:2px solid white;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,0.3);"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      }),
    }).addTo(map);
    routeMarkersRef.current.push(originMarker);

    // Add destination marker (red)
    const destMarker = L.marker([data.route.destination.lat, data.route.destination.lng], {
      icon: L.divIcon({
        className: '',
        html: `<div style="width:16px;height:16px;background:#ef4444;border:2px solid white;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,0.3);"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      }),
    }).addTo(map);
    routeMarkersRef.current.push(destMarker);

    // Show incidents along route
    if (data.incidents && data.incidents.length > 0) {
      data.incidents.forEach((incident: any) => {
        const color = SEVERITY_COLORS[incident.severity] ?? '#6b6359';
        const marker = L.marker([incident.location.lat, incident.location.lng], {
          icon: makeIcon(color, false),
        });

        marker.bindTooltip(incident.title, {
          direction: 'top',
          offset: [0, -6],
        });

        marker.addTo(map);
        markersRef.current.set(incident.id, marker);
      });
    }

    // Fit map to route bounds with padding
    map.fitBounds(polyline.getBounds(), {
      padding: [50, 50],
      duration: 1.5,
    });

    // Store route data and show brief modal
    setRouteData(data);
    setBriefModalOpen(true);
  };

  // Resize map when panels toggle
  useEffect(() => {
    if (!mapRef.current) return;
    setTimeout(() => mapRef.current?.invalidateSize(), 300);
  }, [intelFeedOpen, sidebarOpen]);

  // Sync viewport from store (for zoom-to-incident)
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const [lat, lng] = viewport.center;
    const currentCenter = map.getCenter();
    const dist = Math.abs(currentCenter.lat - lat) + Math.abs(currentCenter.lng - lng);
    if (dist > 0.01 || Math.abs(map.getZoom() - viewport.zoom) > 0.5) {
      map.flyTo([lat, lng], viewport.zoom, { duration: 1.6 });
    }
  }, [viewport]);

  // Sync markers (only when not showing route)
  useEffect(() => {
    if (!mapRef.current || routeData) return;
    const map = mapRef.current;
    const existing = markersRef.current;
    const visibleIds = new Set(visibleIncidents.map(i => i.id));

    // Remove stale markers
    for (const [id, marker] of existing) {
      if (!visibleIds.has(id)) { marker.remove(); existing.delete(id); }
    }

    // Add/update markers
    for (const incident of visibleIncidents) {
      const isSel = selectedIncident?.id === incident.id;
      const color = SEVERITY_COLORS[incident.severity] ?? '#6b6359';

      if (existing.has(incident.id)) {
        const marker = existing.get(incident.id)!;
        marker.setIcon(makeIcon(color, isSel));
        continue;
      }

      const marker = L.marker([incident.location.lat, incident.location.lng], {
        icon: makeIcon(color, isSel),
        zIndexOffset: isSel ? 1000 : 0,
      });

      marker.bindTooltip(incident.title, {
        direction: 'top',
        offset: [0, -6],
        className: '',
      });

      marker.on('click', () => {
        const targetZoom = Math.max(map.getZoom(), 12);
        map.flyTo([incident.location.lat, incident.location.lng], targetZoom, { duration: 1.2 });
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
          map.once('moveend', () => selectIncident(incident));
        } else {
          selectIncident(incident);
        }
      });

      marker.addTo(map);
      existing.set(incident.id, marker);
    }
  }, [visibleIncidents, selectedIncident, routeData]);

  return (
    <div className="relative w-full h-full bg-background">
      {/* Map title bar */}
      <div className="absolute top-0 left-0 right-0 z-[400] flex items-center justify-between gap-3 px-3 py-2 border-b border-border bg-panel/90 pointer-events-none">
        <span className="mono text-[10px] uppercase tracking-widest text-muted-fg">
          Orbital Imagery · Federal Republic of Nigeria
        </span>
        <div className="flex gap-4">
          <Legend color="#d94a2f" label="Active Strike" />
          <Legend color="#c9a84c" label="Monitoring" />
        </div>
      </div>

      {/* Coordinate HUD */}
      <div className="absolute top-10 left-3 z-[400] bg-panel/90 border border-border p-2 mono text-[10px] pointer-events-none">
        <div className="text-muted-fg uppercase tracking-widest text-[9px]">Theater Focus</div>
        <div className="text-heading tabular-nums">9.0820° N · 8.6753° E</div>
      </div>

      {/* Control Buttons */}
      <div className="absolute bottom-4 right-3 z-[500] flex flex-col gap-2">
        <button
          onClick={() => setRouteAnalyzerOpen(!routeAnalyzerOpen)}
          className={`px-3 py-2 text-xs mono uppercase tracking-wider border ${
            routeAnalyzerOpen
              ? 'bg-accent-gold text-background border-accent-gold'
              : 'bg-panel/90 text-body border-border hover:border-accent-gold'
          }`}
          title="Route Safety Analyzer"
        >
          🗺 Route
        </button>
        <button
          onClick={() => setHotelSafetyOpen(!hotelSafetyOpen)}
          className={`px-3 py-2 text-xs mono uppercase tracking-wider border ${
            hotelSafetyOpen
              ? 'bg-accent-gold text-background border-accent-gold'
              : 'bg-panel/90 text-body border-border hover:border-accent-gold'
          }`}
          title="Hotel Area Safety"
        >
          🏨 Hotels
        </button>
        <button
          onClick={() => setEmergencyContactsOpen(!emergencyContactsOpen)}
          className={`px-3 py-2 text-xs mono uppercase tracking-wider border ${
            emergencyContactsOpen
              ? 'bg-red-600 text-white border-red-600'
              : 'bg-panel/90 text-body border-border hover:border-red-600'
          }`}
          title="Emergency Contacts"
        >
          🚨 SOS
        </button>
      </div>

      {/* Panels */}
      {routeAnalyzerOpen && (
        <RouteAnalyzer />
      )}
      {hotelSafetyOpen && <HotelSafety onClose={() => setHotelSafetyOpen(false)} />}
      {emergencyContactsOpen && <EmergencyContacts onClose={() => setEmergencyContactsOpen(false)} />}

      {/* Route Brief Modal */}
      {briefModalOpen && routeData && (
        <RouteBriefModal
          routeData={routeData}
          onClose={() => {
            setBriefModalOpen(false);
            // Optionally clear route visualization
            // setRouteData(null);
          }}
        />
      )}

      <div ref={containerRef} className="absolute inset-0" style={{ background: '#0a0a0a' }} />
    </div>
  );
}

function makeIcon(color: string, selected: boolean): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div class="ripple-marker${selected ? ' sel' : ''}" style="--mc:${color}"><span class="ring"></span><span class="ring delay"></span><span class="core"></span></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  });
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-2 h-2" style={{ background: color }} />
      <span className="mono text-[9px] uppercase tracking-wider text-body">{label}</span>
    </div>
  );
}
