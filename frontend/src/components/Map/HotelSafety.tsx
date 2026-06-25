import { useState } from 'react';
import api from '../../api/client';

interface HotelSafetyProps {
  onClose: () => void;
}

export default function HotelSafety({ onClose }: HotelSafetyProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [searching, setSearching] = useState(false);

  // Geocode hotel using OpenStreetMap Nominatim
  const geocodeHotel = async (query: string): Promise<{ lat: number; lng: number; name: string; city: string } | null> => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query + ' Nigeria')}&format=json&limit=1`,
        { headers: { 'User-Agent': 'Watchman-NG/1.0' } }
      );
      const data = await res.json();
      if (data && data.length > 0) {
        const parts = data[0].display_name.split(',');
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          name: parts[0],
          city: parts[1]?.trim() || parts[0]
        };
      }
      return null;
    } catch (err) {
      console.error('Geocoding error:', err);
      return null;
    }
  };

  const checkHotelSafety = async () => {
    if (!searchTerm.trim()) {
      setError('Please enter a hotel name or address');
      return;
    }

    setLoading(true);
    setSearching(true);
    setError('');
    setResult(null);

    try {
      // Geocode the hotel
      const hotelData = await geocodeHotel(searchTerm);
      setSearching(false);

      if (!hotelData) {
        setError('Could not find this location. Try a more specific name or address.');
        setLoading(false);
        return;
      }

      // Get safety data from backend
      const res = await api.get('/route/hotel-safety', {
        params: {
          lat: hotelData.lat,
          lng: hotelData.lng,
          hotelName: hotelData.name,
          city: hotelData.city,
        },
      });

      setResult({
        hotel: hotelData.name,
        city: hotelData.city,
        coords: [hotelData.lat, hotelData.lng],
        ...res.data.data,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to check hotel safety');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="absolute top-16 left-3 z-[500] w-80 bg-panel border border-border shadow-2xl max-h-[calc(100vh-100px)] overflow-y-auto">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border sticky top-0 bg-panel">
        <span className="mono text-xs uppercase tracking-wider text-heading">Hotel Safety</span>
        <button onClick={onClose} className="text-muted-fg hover:text-heading">✕</button>
      </div>

      <div className="p-3 space-y-3">
        {!result && (
          <>
            <div className="text-[10px] text-muted-fg leading-relaxed">
              Enter any hotel, address, or area in Nigeria to check safety within 5km radius
            </div>

            {/* Search */}
            <div>
              <label className="block mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                Search Hotel or Area {searching && <span className="text-accent-gold">Searching...</span>}
              </label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && checkHotelSafety()}
                placeholder="e.g. Eko Hotel Lagos"
                className="w-full px-2 py-1.5 text-xs bg-background border border-border text-heading focus:border-accent-gold outline-none"
              />
            </div>

            <button
              onClick={checkHotelSafety}
              disabled={loading || !searchTerm.trim()}
              className="w-full px-3 py-2 text-xs mono uppercase tracking-wider bg-accent-gold text-background hover:bg-accent-gold/90 disabled:opacity-50"
            >
              {loading ? 'Checking Safety...' : 'Check Area Safety'}
            </button>

            {/* Error */}
            {error && (
              <div className="px-2 py-1.5 text-xs bg-red-900/20 border border-red-800 text-red-400">
                {error}
              </div>
            )}

            {/* Quick examples */}
            <div className="pt-2 border-t border-border">
              <div className="mono text-[9px] uppercase tracking-widest text-muted-fg mb-2">
                Popular Hotels
              </div>
              <div className="space-y-1">
                {[
                  'Eko Hotel Lagos',
                  'Transcorp Hilton Abuja',
                  'Hotel Presidential Port Harcourt',
                  'Radisson Blu Lagos',
                  'Nicon Luxury Abuja',
                ].map(hotel => (
                  <button
                    key={hotel}
                    onClick={() => setSearchTerm(hotel)}
                    className="block w-full text-left px-2 py-1 text-[11px] bg-background border border-border hover:border-accent-gold text-body"
                  >
                    {hotel}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {loading && !searching && (
          <div className="text-xs text-muted-fg text-center py-4">
            Analyzing area safety...
          </div>
        )}

        {/* Result */}
        {result && !loading && (
          <div className="space-y-2 text-xs">
            {/* Hotel info */}
            <div className="px-2 py-2 bg-background border border-border">
              <div className="font-medium text-heading mb-1">{result.hotel}</div>
              <div className="text-[10px] text-muted-fg">{result.city}</div>
            </div>

            {/* Safety summary */}
            <div
              className="px-2 py-2 border"
              style={{
                borderColor: result.riskColor || '#65a30d',
                backgroundColor: `${result.riskColor || '#65a30d'}20`
              }}
            >
              <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                Area Safety (5km radius)
              </div>
              <div className="flex items-center gap-2 mb-1">
                <span className="mono text-[10px] text-muted-fg">Risk Score:</span>
                <span className="mono font-bold" style={{ color: result.riskColor || '#65a30d' }}>
                  {result.riskScore || 0}/100
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="mono text-[10px] text-muted-fg">Recent Incidents:</span>
                <span className="text-heading font-medium">{result.totalIncidents || 0}</span>
              </div>
            </div>

            {/* AI Brief */}
            {result.aiBrief && (
              <div className="px-2 py-2 bg-background border border-accent-gold">
                <div className="mono text-[10px] uppercase tracking-widest text-accent-gold mb-2">
                  🤖 AI Area Assessment
                </div>
                <div className="text-[11px] text-body leading-relaxed whitespace-pre-line">
                  {result.aiBrief}
                </div>
              </div>
            )}

            {/* Threat breakdown */}
            {result.threatVectors && Object.values(result.threatVectors).some((v: any) => v > 0) && (
              <div className="px-2 py-2 bg-background border border-border">
                <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                  Threat Breakdown
                </div>
                <div className="space-y-1">
                  {Object.entries(result.threatVectors)
                    .filter(([_, count]) => (count as number) > 0)
                    .map(([type, count]) => (
                      <div key={type} className="flex justify-between text-[11px]">
                        <span className="text-body capitalize">{type.replace('_', ' ')}:</span>
                        <span className="text-heading font-medium">{count as number}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Recent incidents */}
            {result.incidents && result.incidents.length > 0 && (
              <div className="px-2 py-2 bg-background border border-border">
                <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-2">
                  Recent Incidents (Last 7 Days)
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {result.incidents.slice(0, 5).map((inc: any) => (
                    <div key={inc.id} className="pb-2 border-b border-border last:border-0">
                      <div className="text-[11px] text-heading font-medium leading-tight">
                        {inc.title}
                      </div>
                      <div className="text-[10px] text-muted-fg mt-1">
                        {new Date(inc.occurred_at).toLocaleDateString()} · {inc.category}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(!result.incidents || result.incidents.length === 0) && (
              <div className="px-2 py-2 bg-green-900/20 border border-green-800 text-green-400 text-[11px]">
                ✓ No recent incidents reported within 5km
              </div>
            )}

            {/* Back button */}
            <button
              onClick={() => setResult(null)}
              className="w-full px-3 py-2 text-xs mono uppercase tracking-wider bg-background border border-border hover:border-accent-gold text-body"
            >
              ← Search Another Location
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
