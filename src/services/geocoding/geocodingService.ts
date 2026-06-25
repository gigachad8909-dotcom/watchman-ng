/**
 * Geocoding service using Nominatim (OpenStreetMap).
 * Falls back to Nigeria state centroids if Nominatim fails.
 *
 * Nominatim usage policy: max 1 req/second, must set User-Agent.
 * For production, consider self-hosting Nominatim or using a paid provider.
 */

import axios from 'axios';
import { STATE_CENTROIDS, NIGERIA_STATES, NIGERIAN_LGA_COORDS } from '../../utils/nigeriaGeography';

const NOMINATIM_BASE = process.env.NOMINATIM_BASE_URL ?? 'https://nominatim.openstreetmap.org';
const USER_AGENT     = process.env.NOMINATIM_USER_AGENT ?? 'WatchmanNG/1.0';

// Rate limiter: ensure at most 1 request per second
let lastRequest = 0;
async function rateLimit() {
  const now  = Date.now();
  const diff = now - lastRequest;
  if (diff < 1100) await new Promise(r => setTimeout(r, 1100 - diff));
  lastRequest = Date.now();
}

export interface GeocodeResult {
  lat:      number;
  lng:      number;
  display:  string;
  state:    string;
  lga:      string;
  accuracy: 'exact' | 'approximate' | 'city-level';
}

/**
 * Fast local lookup: scan NIGERIAN_LGA_COORDS for any city name mentioned
 * in the address string. Much faster and more accurate than Nominatim for
 * common Nigerian cities.
 */
function localCityLookup(address: string, stateHint: string): GeocodeResult | null {
  const lower = address.toLowerCase();

  // Longest-match: try longer city names first (avoids "Jos" matching "Jostle")
  const entries = Object.entries(NIGERIAN_LGA_COORDS).sort(
    (a, b) => b[0].length - a[0].length
  );

  for (const [city, data] of entries) {
    // Match whole-word or phrase (not a substring of a longer word)
    const pattern = new RegExp(`(^|[^a-z])${city.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`, 'i');
    if (pattern.test(lower)) {
      // Use the authoritative state from the local DB, not the AI-extracted stateHint
      const state = data.state || normalizeState(stateHint) || 'Unknown';
      return { lat: data.lat, lng: data.lng, display: `${city}, ${state}, Nigeria`, state, lga: city, accuracy: 'approximate' };
    }
  }
  return null;
}

/** Forward geocode: text → coordinates */
export async function geocodeAddress(address: string): Promise<GeocodeResult | null> {
  // ── Pass 1: local city lookup (instant, accurate) ─────────────────
  const stateHint = address.split(',').slice(-2).join(' ');
  const local = localCityLookup(address, stateHint);
  if (local) return local;

  try {
    await rateLimit();

    // Append Nigeria to constrain results
    const query = address.toLowerCase().includes('nigeria') ? address : `${address}, Nigeria`;

    const { data } = await axios.get(`${NOMINATIM_BASE}/search`, {
      params: {
        q:              query,
        format:         'json',
        limit:          1,
        countrycodes:   'ng',
        addressdetails: 1,
      },
      headers: { 'User-Agent': USER_AGENT },
      timeout: 8000,
    });

    if (!data || data.length === 0) return fallbackByStateName(address);

    const r = data[0];
    const addr = r.address ?? {};

    const state = normalizeState(
      addr.state ?? addr.county ?? ''
    );
    const lga = addr.county ?? addr.city_district ?? addr.city ?? addr.town ?? '';

    return {
      lat:     parseFloat(r.lat),
      lng:     parseFloat(r.lon),
      display: r.display_name,
      state,
      lga,
      accuracy: r.type === 'house' || r.type === 'building' ? 'exact' : 'approximate',
    };
  } catch {
    return fallbackByStateName(address);
  }
}

/** Reverse geocode: coordinates → address */
export async function reverseGeocode(lat: number, lng: number): Promise<{
  address: string;
  state:   string;
  lga:     string;
} | null> {
  try {
    await rateLimit();

    const { data } = await axios.get(`${NOMINATIM_BASE}/reverse`, {
      params: {
        lat,
        lon:    lng,
        format: 'json',
        zoom:   16,
        addressdetails: 1,
      },
      headers: { 'User-Agent': USER_AGENT },
      timeout: 8000,
    });

    if (!data || data.error) return null;

    const addr  = data.address ?? {};
    const state = normalizeState(addr.state ?? '');
    const lga   = addr.county ?? addr.city_district ?? addr.city ?? addr.town ?? '';

    // Build a human-readable address
    const parts = [
      addr.road ?? addr.pedestrian,
      addr.neighbourhood ?? addr.suburb,
      addr.city ?? addr.town ?? addr.village,
      state,
    ].filter(Boolean);

    return {
      address: parts.join(', ') || data.display_name,
      state,
      lga,
    };
  } catch {
    return null;
  }
}

/** Match AI-extracted state text to canonical state name */
function normalizeState(raw: string): string {
  if (!raw) return 'Unknown';
  const lower = raw.toLowerCase().replace(' state', '').trim();
  const match = NIGERIA_STATES.find(
    s => s.toLowerCase() === lower || lower.includes(s.toLowerCase())
  );
  return match ?? raw;
}

/** Fallback: extract state name from text and use centroid */
function fallbackByStateName(text: string): GeocodeResult | null {
  const lower = text.toLowerCase();
  const state = NIGERIA_STATES.find(s => lower.includes(s.toLowerCase()));
  if (!state) return null;

  const centroid = STATE_CENTROIDS[state];
  if (!centroid) return null;

  return {
    lat:      centroid.lat,
    lng:      centroid.lng,
    display:  `${state} State, Nigeria`,
    state,
    lga:      '',
    accuracy: 'city-level',
  };
}
