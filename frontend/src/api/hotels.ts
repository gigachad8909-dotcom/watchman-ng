const API_URL = 'http://localhost:4000';

export interface Hotel {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  contact?: string;
  source?: string;
  city?: string;
  state?: string;
  country?: string;
}

export interface HotelWithThreat extends Hotel {
  incident_count: number;
  threat_level: 'safe' | 'low' | 'medium' | 'high';
  nearby_incidents: Array<{
    id: number;
    type: string;
    severity: string;
    distance_km: number;
  }>;
}

export async function fetchHotelsWithThreat(
  lat: number = 6.5244,
  lng: number = 3.3792,
  radius: number = 20000
): Promise<HotelWithThreat[]> {
  const response = await fetch(
    `${API_URL}/api/hotels/threat-analysis?lat=${lat}&lng=${lng}&radius=${radius}`
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch hotels: ${response.statusText}`);
  }
  return response.json();
}

export async function searchHotels(query: string, limit: number = 10): Promise<Hotel[]> {
  const response = await fetch(
    `${API_URL}/api/hotels/search?query=${encodeURIComponent(query)}&limit=${limit}`
  );
  if (!response.ok) {
    throw new Error(`Failed to search hotels: ${response.statusText}`);
  }
  const data = await response.json();
  return data.hotels || [];
}
