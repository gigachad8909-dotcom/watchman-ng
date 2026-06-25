/**
 * Location-based alert service.
 * Clients register their coordinates; when a new incident is inserted,
 * subscribers within their radius receive a real-time alert.
 */

import { getIO } from '../../socket/socketManager';

interface Subscriber {
  socketId: string;
  lat:      number;
  lng:      number;
  radiusKm: number;
}

const subscribers = new Map<string, Subscriber>();

/** Register a client's location for proximity alerts */
export function registerSubscriber(socketId: string, lat: number, lng: number, radiusKm: number) {
  subscribers.set(socketId, { socketId, lat, lng, radiusKm });
}

/** Remove a disconnected client */
export function removeSubscriber(socketId: string) {
  subscribers.delete(socketId);
}

/** Haversine distance in km */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R    = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a    = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Dispatch alert to all subscribers within radius of the incident */
export function dispatchAlerts(incident: {
  id: string;
  location: { lat: number; lng: number };
  severity: string;
}) {
  const io = getIO();
  if (!io) return;

  for (const sub of subscribers.values()) {
    const distKm = haversineKm(sub.lat, sub.lng, incident.location.lat, incident.location.lng);
    if (distKm <= sub.radiusKm) {
      io.to(sub.socketId).emit('alert:new', {
        id:          `alert-${Date.now()}-${sub.socketId}`,
        incidentId:  incident.id,
        incident,
        triggeredAt: new Date().toISOString(),
        distanceKm:  Math.round(distKm * 10) / 10,
        read:        false,
      });
    }
  }
}
