import { Router, Request, Response } from 'express';
import { query } from '../db/pool';

const router = Router();

interface HotelWithThreat {
  id: number;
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

// Haversine distance formula (returns km)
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

// GET /api/hotels/threat-analysis - fetch hotels with incident analysis
router.get('/threat-analysis', async (req: Request, res: Response) => {
  try {
    // Fetch all hotels
    const hotels = await query<any>(
      'SELECT id, name, address, lat, lng, rating, contact, created_at FROM hotels ORDER BY name'
    );

    // Fetch incidents from last 30 days
    const incidents = await query<any>(
      `SELECT id, incident_type, severity, lat, lng, timestamp
       FROM incidents
       WHERE timestamp >= NOW() - INTERVAL '30 days'
       AND lat IS NOT NULL AND lng IS NOT NULL`
    );

    // Calculate threat level for each hotel
    const hotelsWithThreat: HotelWithThreat[] = hotels.map(hotel => {
      const nearbyIncidents = incidents
        .map(inc => {
          const distance = haversineDistance(hotel.lat, hotel.lng, inc.lat, inc.lng);
          return { ...inc, distance_km: distance };
        })
        .filter(inc => inc.distance_km <= 2) // Within 2km
        .sort((a, b) => a.distance_km - b.distance_km);

      const incidentCount = nearbyIncidents.length;

      let threatLevel: 'safe' | 'low' | 'medium' | 'high';
      if (incidentCount >= 5) {
        threatLevel = 'high';
      } else if (incidentCount >= 2) {
        threatLevel = 'medium';
      } else if (incidentCount === 1) {
        threatLevel = 'low';
      } else {
        threatLevel = 'safe';
      }

      return {
        id: hotel.id,
        name: hotel.name,
        address: hotel.address,
        lat: hotel.lat,
        lng: hotel.lng,
        rating: hotel.rating,
        contact: hotel.contact,
        incident_count: incidentCount,
        threat_level: threatLevel,
        nearby_incidents: nearbyIncidents.slice(0, 10).map(inc => ({
          id: inc.id,
          type: inc.incident_type,
          severity: inc.severity,
          distance_km: inc.distance_km,
        })),
      };
    });

    res.json(hotelsWithThreat);
  } catch (error) {
    console.error('Error fetching hotel threat analysis:', error);
    res.status(500).json({ error: 'Failed to fetch hotel threat analysis' });
  }
});

// GET /api/hotels - fetch all hotels
router.get('/', async (req: Request, res: Response) => {
  try {
    const result = await query<any>(
      'SELECT id, name, address, lat, lng, rating, contact, created_at FROM hotels ORDER BY name'
    );
    res.json(result);
  } catch (error) {
    console.error('Error fetching hotels:', error);
    res.status(500).json({ error: 'Failed to fetch hotels' });
  }
});

export default router;
