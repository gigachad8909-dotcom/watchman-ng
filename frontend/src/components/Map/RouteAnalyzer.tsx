import { useState, useEffect, useRef } from 'react';
import { Polyline, Marker, Circle, useMap } from 'react-leaflet';
import { Icon, LatLngExpression } from 'leaflet';
import { useIncidentStore } from '../../store/incidentStore';

interface RoutePoint {
  lat: number;
  lng: number;
  address?: string;
}

interface PhotonResult {
  geometry: {
    coordinates: [number, number];
  };
  properties: {
    name: string;
    street?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

interface ValhallaRoute {
  distance: number;
  duration: number;
  geometry: LatLngExpression[];
}

interface RouteIncident {
  id: number;
  type: string;
  severity: string;
  lat: number;
  lng: number;
  distance_from_route: number;
}

const waypointIcon = new Icon({
  iconUrl: '/markers/waypoint.png',
  iconSize: [20, 20],
  iconAnchor: [10, 20],
});

// Search location using Photon (free, no rate limits)
async function searchLocation(query: string): Promise<PhotonResult[]> {
  if (!query || query.length < 3) return [];
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'WatchmanSOC/1.0' }
    });
    if (!response.ok) return [];
    const data = await response.json();
    return data.features || [];
  } catch (error) {
    console.error('Photon search error:', error);
    return [];
  }
}

// Fetch route using Valhalla (via OpenStreetMap public instance)
async function fetchValhallaRoute(start: RoutePoint, end: RoutePoint, mode: 'auto' | 'pedestrian' | 'bicycle' = 'auto'): Promise<ValhallaRoute | null> {
  try {
    const valhallaUrl = 'https://valhalla1.openstreetmap.de/route';

    const requestBody = {
      locations: [
        { lat: start.lat, lon: start.lng },
        { lat: end.lat, lon: end.lng }
      ],
      costing: mode,
      directions_options: {
        units: 'kilometers'
      }
    };

    const response = await fetch(valhallaUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'WatchmanSOC/1.0'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      console.warn('Valhalla failed, falling back to OSRM');
      return fetchOSRMRoute(start, end);
    }

    const data = await response.json();
    if (!data.trip || !data.trip.legs || data.trip.legs.length === 0) {
      return fetchOSRMRoute(start, end);
    }

    const leg = data.trip.legs[0];
    const shape = leg.shape;

    // Decode polyline6 format (Valhalla uses precision 6)
    const coords = decodePolyline(shape, 6);

    return {
      distance: leg.summary.length * 1000, // km to meters
      duration: leg.summary.time,
      geometry: coords,
    };
  } catch (error) {
    console.error('Valhalla routing error, falling back to OSRM:', error);
    return fetchOSRMRoute(start, end);
  }
}

// Fallback: OSRM routing
async function fetchOSRMRoute(start: RoutePoint, end: RoutePoint): Promise<ValhallaRoute | null> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    if (!response.ok) return null;

    const data = await response.json();
    if (!data.routes || data.routes.length === 0) return null;

    const route = data.routes[0];
    const coords = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as LatLngExpression);

    return {
      distance: route.distance,
      duration: route.duration,
      geometry: coords,
    };
  } catch (error) {
    console.error('OSRM routing error:', error);
    return null;
  }
}

// Decode polyline with custom precision
function decodePolyline(encoded: string, precision: number = 5): LatLngExpression[] {
  const factor = Math.pow(10, precision);
  const coords: LatLngExpression[] = [];
  let index = 0, lat = 0, lng = 0;

  while (index < encoded.length) {
    let shift = 0, result = 0, byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dlat = (result & 1) ? ~(result >> 1) : (result >> 1);
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dlng = (result & 1) ? ~(result >> 1) : (result >> 1);
    lng += dlng;

    coords.push([lat / factor, lng / factor]);
  }

  return coords;
}

// Calculate distance from point to line segment
function pointToSegmentDistance(point: [number, number], seg1: [number, number], seg2: [number, number]): number {
  const [px, py] = point;
  const [x1, y1] = seg1;
  const [x2, y2] = seg2;

  const A = px - x1;
  const B = py - y1;
  const C = x2 - x1;
  const D = y2 - y1;

  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = -1;
  if (lenSq !== 0) param = dot / lenSq;

  let xx, yy;
  if (param < 0) {
    xx = x1;
    yy = y1;
  } else if (param > 1) {
    xx = x2;
    yy = y2;
  } else {
    xx = x1 + param * C;
    yy = y1 + param * D;
  }

  const dx = px - xx;
  const dy = py - yy;
  return Math.sqrt(dx * dx + dy * dy) * 111;
}

// Find incidents near route (within 500m corridor)
function findIncidentsAlongRoute(route: LatLngExpression[], incidents: any[]): RouteIncident[] {
  const routeIncidents: RouteIncident[] = [];
  const corridorWidthKm = 0.5;

  incidents.forEach(incident => {
    if (!incident.lat || !incident.lng) return;

    let minDistance = Infinity;
    for (let i = 0; i < route.length - 1; i++) {
      const seg1 = route[i] as [number, number];
      const seg2 = route[i + 1] as [number, number];
      const dist = pointToSegmentDistance([incident.lat, incident.lng], seg1, seg2);
      minDistance = Math.min(minDistance, dist);
    }

    if (minDistance <= corridorWidthKm) {
      routeIncidents.push({
        id: incident.id,
        type: incident.incidentType,
        severity: incident.severity,
        lat: incident.lat,
        lng: incident.lng,
        distance_from_route: minDistance,
      });
    }
  });

  return routeIncidents.sort((a, b) => a.distance_from_route - b.distance_from_route);
}

// Calculate safety score
function calculateSafetyScore(routeIncidents: RouteIncident[]): {
  score: number;
  level: 'safe' | 'low-risk' | 'moderate-risk' | 'high-risk';
  color: string;
} {
  const criticalCount = routeIncidents.filter(i => i.severity === 'critical').length;
  const highCount = routeIncidents.filter(i => i.severity === 'high').length;

  const riskScore = criticalCount * 10 + highCount * 5 + routeIncidents.length;

  let level: 'safe' | 'low-risk' | 'moderate-risk' | 'high-risk';
  let color: string;
  let score: number;

  if (riskScore === 0) {
    level = 'safe';
    color = '#16a34a';
    score = 100;
  } else if (riskScore <= 5) {
    level = 'low-risk';
    color = '#ca8a04';
    score = 75;
  } else if (riskScore <= 15) {
    level = 'moderate-risk';
    color = '#ea580c';
    score = 50;
  } else {
    level = 'high-risk';
    color = '#dc2626';
    score = 25;
  }

  return { score, level, color };
}

export default function RouteAnalyzer() {
  const incidents = useIncidentStore(s => s.incidents);
  const [start, setStart] = useState<RoutePoint | null>(null);
  const [end, setEnd] = useState<RoutePoint | null>(null);
  const [route, setRoute] = useState<ValhallaRoute | null>(null);
  const [routeIncidents, setRouteIncidents] = useState<RouteIncident[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [routingEngine, setRoutingEngine] = useState<'valhalla' | 'osrm'>('valhalla');
  const map = useMap();

  // Location search state
  const [startQuery, setStartQuery] = useState('');
  const [endQuery, setEndQuery] = useState('');
  const [startResults, setStartResults] = useState<PhotonResult[]>([]);
  const [endResults, setEndResults] = useState<PhotonResult[]>([]);
  const [showStartResults, setShowStartResults] = useState(false);
  const [showEndResults, setShowEndResults] = useState(false);
  const startInputRef = useRef<HTMLInputElement>(null);
  const endInputRef = useRef<HTMLInputElement>(null);

  // Search start location
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (startQuery.length >= 3) {
        const results = await searchLocation(startQuery);
        setStartResults(results);
        setShowStartResults(true);
      } else {
        setStartResults([]);
        setShowStartResults(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [startQuery]);

  // Search end location
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (endQuery.length >= 3) {
        const results = await searchLocation(endQuery);
        setEndResults(results);
        setShowEndResults(true);
      } else {
        setEndResults([]);
        setShowEndResults(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [endQuery]);

  // Analyze route when start/end change
  useEffect(() => {
    if (!start || !end) return;

    async function analyze() {
      setLoading(true);
      setError(null);
      try {
        const valhallaRoute = await fetchValhallaRoute(start!, end!);
        if (!valhallaRoute) {
          setError('Could not find route');
          return;
        }

        setRoute(valhallaRoute);
        const incidentsAlong = findIncidentsAlongRoute(valhallaRoute.geometry, incidents);
        setRouteIncidents(incidentsAlong);

        map.fitBounds(valhallaRoute.geometry as any, { padding: [50, 50] });
      } catch (err) {
        setError('Route analysis failed');
      } finally {
        setLoading(false);
      }
    }

    analyze();
  }, [start, end, incidents, map]);

  const safety = route ? calculateSafetyScore(routeIncidents) : null;

  const formatAddress = (props: PhotonResult['properties']) => {
    const parts = [props.name, props.street, props.city, props.state].filter(Boolean);
    return parts.join(', ');
  };

  return (
    <>
      {/* Control panel */}
      <div className="absolute top-4 left-4 z-[999] bg-panel border border-border p-4 w-80">
        <h3 className="text-sm mono uppercase tracking-wider text-heading mb-3 border-b border-border pb-2">
          🗺️ Route Safety Analyzer
        </h3>

        <div className="space-y-3 text-xs">
          <div className="relative">
            <label className="block text-muted-fg mb-1 uppercase text-[10px]">Start Location</label>
            <input
              ref={startInputRef}
              type="text"
              placeholder="Search location..."
              className="w-full bg-background border border-border px-2 py-1.5 text-xs text-heading"
              value={start ? start.address : startQuery}
              onChange={(e) => {
                setStartQuery(e.target.value);
                setStart(null);
              }}
              onFocus={() => startResults.length > 0 && setShowStartResults(true)}
            />
            {showStartResults && startResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-panel border border-border max-h-48 overflow-y-auto z-[1000]">
                {startResults.map((result, idx) => (
                  <button
                    key={idx}
                    className="w-full text-left px-2 py-2 text-[11px] hover:bg-background border-b border-border last:border-b-0"
                    onClick={() => {
                      setStart({
                        lat: result.geometry.coordinates[1],
                        lng: result.geometry.coordinates[0],
                        address: formatAddress(result.properties),
                      });
                      setStartQuery('');
                      setShowStartResults(false);
                    }}
                  >
                    <div className="text-heading">{formatAddress(result.properties)}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="relative">
            <label className="block text-muted-fg mb-1 uppercase text-[10px]">End Location</label>
            <input
              ref={endInputRef}
              type="text"
              placeholder="Search location..."
              className="w-full bg-background border border-border px-2 py-1.5 text-xs text-heading"
              value={end ? end.address : endQuery}
              onChange={(e) => {
                setEndQuery(e.target.value);
                setEnd(null);
              }}
              onFocus={() => endResults.length > 0 && setShowEndResults(true)}
            />
            {showEndResults && endResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-panel border border-border max-h-48 overflow-y-auto z-[1000]">
                {endResults.map((result, idx) => (
                  <button
                    key={idx}
                    className="w-full text-left px-2 py-2 text-[11px] hover:bg-background border-b border-border last:border-b-0"
                    onClick={() => {
                      setEnd({
                        lat: result.geometry.coordinates[1],
                        lng: result.geometry.coordinates[0],
                        address: formatAddress(result.properties),
                      });
                      setEndQuery('');
                      setShowEndResults(false);
                    }}
                  >
                    <div className="text-heading">{formatAddress(result.properties)}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading && (
            <div className="text-primary text-center py-2">Analyzing route...</div>
          )}

          {error && (
            <div className="text-sev-high text-center py-2">{error}</div>
          )}

          {route && safety && (
            <div className="pt-3 border-t border-border space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-fg">Distance:</span>
                <span className="text-heading font-semibold">{(route.distance / 1000).toFixed(1)} km</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-fg">Duration:</span>
                <span className="text-heading font-semibold">{Math.round(route.duration / 60)} min</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-fg">Incidents:</span>
                <span className="text-heading font-semibold">{routeIncidents.length}</span>
              </div>

              <div className="pt-2 border-t border-border">
                <div className="text-[10px] uppercase tracking-wider text-muted-fg mb-1">Safety Score</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-background border border-border rounded overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{ width: `${safety.score}%`, background: safety.color }}
                    />
                  </div>
                  <span className="text-lg font-bold mono" style={{ color: safety.color }}>
                    {safety.score}
                  </span>
                </div>
                <div className="text-[11px] uppercase mt-1" style={{ color: safety.color }}>
                  {safety.level}
                </div>
              </div>
            </div>
          )}

          {routeIncidents.length > 0 && (
            <div className="pt-3 border-t border-border">
              <div className="text-[10px] uppercase tracking-wider text-muted-fg mb-2">Incidents Along Route</div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {routeIncidents.slice(0, 10).map((inc) => (
                  <div key={inc.id} className="text-[11px] flex justify-between">
                    <span className="text-body">{inc.type}</span>
                    <span className="text-muted-fg">{(inc.distance_from_route * 1000).toFixed(0)}m</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={() => {
              setStart(null);
              setEnd(null);
              setRoute(null);
              setRouteIncidents([]);
              setStartQuery('');
              setEndQuery('');
            }}
            className="w-full px-3 py-2 border border-border text-body hover:border-primary hover:text-primary transition-colors text-xs uppercase tracking-wider"
          >
            Clear Route
          </button>
        </div>
      </div>

      {/* Route polyline */}
      {route && (
        <Polyline
          positions={route.geometry}
          pathOptions={{
            color: safety?.color || '#3b82f6',
            weight: 5,
            opacity: 0.8,
          }}
        />
      )}

      {/* 500m corridor visualization */}
      {route && route.geometry.map((pos, idx) => (
        <Circle
          key={idx}
          center={pos}
          radius={500}
          pathOptions={{
            color: safety?.color || '#3b82f6',
            fillColor: safety?.color || '#3b82f6',
            fillOpacity: 0.05,
            weight: 0,
          }}
        />
      ))}

      {/* Start/end markers */}
      {start && (
        <Marker position={[start.lat, start.lng]} icon={waypointIcon} />
      )}
      {end && (
        <Marker position={[end.lat, end.lng]} icon={waypointIcon} />
      )}

      {/* Incident markers along route */}
      {routeIncidents.map((inc) => (
        <Circle
          key={inc.id}
          center={[inc.lat, inc.lng]}
          radius={50}
          pathOptions={{
            color: inc.severity === 'critical' ? '#dc2626' : inc.severity === 'high' ? '#ea580c' : '#ca8a04',
            fillColor: inc.severity === 'critical' ? '#dc2626' : inc.severity === 'high' ? '#ea580c' : '#ca8a04',
            fillOpacity: 0.5,
            weight: 2,
          }}
        />
      ))}
    </>
  );
}
