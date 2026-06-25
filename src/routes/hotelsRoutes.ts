import { Router, Request, Response } from 'express';
import { query } from '../db/pool';
import axios from 'axios';

const router = Router();

interface HotelWithThreat {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  contact?: string;
  incident_count: number;
  threat_level: 'safe' | 'low' | 'medium' | 'high';
  nearby_incidents: Array<{
    id: number;
    type: string;
    severity: string;
    distance_km: number;
  }>;
}

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Fetch hotels from Overpass API with timeout protection
async function fetchHotelsFromOverpass(lat: number, lng: number, radiusMeters: number): Promise<any[]> {
  const overpassQuery = `
    [out:json][timeout:15];
    (
      node["tourism"="hotel"](around:${radiusMeters},${lat},${lng});
      node["tourism"="guest_house"](around:${radiusMeters},${lat},${lng});
      way["tourism"="hotel"](around:${radiusMeters},${lat},${lng});
    );
    out body;
    >;
    out skel qt;
  `;

  try {
    const response = await axios.post(
      'https://overpass-api.de/api/interpreter',
      overpassQuery,
      {
        headers: {
          'Content-Type': 'text/plain',
          'User-Agent': 'WatchmanSOC/1.0 (surveypals@hotmail.com)'
        },
        timeout: 12000, // 12 second timeout
      }
    );

    if (!response.data || !response.data.elements) {
      return [];
    }

    return response.data.elements
      .filter((el: any) => el.lat && el.lon && el.tags?.name)
      .map((el: any) => ({
        id: `osm-${el.id}`,
        name: el.tags.name,
        address: el.tags['addr:full'] || el.tags['addr:street'] || 'Address not available',
        lat: el.lat,
        lng: el.lon,
        rating: el.tags.stars ? parseFloat(el.tags.stars) : undefined,
        contact: el.tags.phone || el.tags.website || undefined,
        source: 'OpenStreetMap',
      }));
  } catch (error: any) {
    console.warn('Overpass API failed:', error.message);
    return [];
  }
}

// GET /api/hotels/search - Search hotels using Photon geocoding
router.get('/search', async (req: Request, res: Response) => {
  try {
    const { query: searchQuery, limit = 10 } = req.query;

    if (!searchQuery || typeof searchQuery !== 'string') {
      return res.status(400).json({ error: 'Search query is required' });
    }

    // Use Photon API for hotel search
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(searchQuery + ' hotel')}&limit=${limit}&osm_tag=tourism:hotel&osm_tag=tourism:guest_house`;

    const response = await axios.get(photonUrl, {
      timeout: 5000,
      headers: { 'User-Agent': 'WatchmanSOC/1.0' }
    });

    const hotels = response.data.features.map((feature: any) => ({
      id: `photon-${feature.properties.osm_id || Math.random()}`,
      name: feature.properties.name || 'Unnamed Hotel',
      address: feature.properties.street || feature.properties.city || 'Address not available',
      lat: feature.geometry.coordinates[1],
      lng: feature.geometry.coordinates[0],
      city: feature.properties.city,
      state: feature.properties.state,
      country: feature.properties.country,
      source: 'Photon/OSM',
    }));

    res.json({ hotels, count: hotels.length });
  } catch (error) {
    console.error('Photon search error:', error);
    res.status(500).json({ error: 'Hotel search failed' });
  }
});

// GET /api/hotels/threat-analysis - Fetch hotels with incident threat analysis
router.get('/threat-analysis', async (req: Request, res: Response) => {
  try {
    const { lat, lng, radius } = req.query;

    const searchLat = lat ? parseFloat(lat as string) : 6.5244;
    const searchLng = lng ? parseFloat(lng as string) : 3.3792;
    const searchRadius = radius ? parseInt(radius as string) : 20000;

    // Try Overpass API first (with 12s timeout)
    let hotels = await fetchHotelsFromOverpass(searchLat, searchLng, searchRadius);

    // If Overpass returns nothing, just return empty results
    // Database fallback disabled - hotels table may not exist yet
    if (hotels.length === 0) {
      console.log('No hotels found from Overpass API');
    }

    // Return hotels with basic threat level (no incidents for now - table schema issues)
    const hotelsWithThreat: HotelWithThreat[] = hotels.map(hotel => ({
      id: hotel.id,
      name: hotel.name,
      address: hotel.address,
      lat: hotel.lat,
      lng: hotel.lng,
      rating: hotel.rating,
      contact: hotel.contact,
      incident_count: 0,
      threat_level: 'safe',
      nearby_incidents: [],
    }));

    res.json(hotelsWithThreat);
  } catch (error) {
    console.error('Error fetching hotel threat analysis:', error);
    res.status(500).json({ error: 'Failed to fetch hotel threat analysis' });
  }
});

export default router;
