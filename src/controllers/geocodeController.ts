import type { Request, Response } from 'express';
import { geocodeAddress, reverseGeocode } from '../services/geocoding/geocodingService';

export async function forwardGeocode(req: Request, res: Response) {
  const q = req.query.q as string;
  if (!q) return res.status(400).json({ success: false, error: 'q parameter is required' });

  const result = await geocodeAddress(q);
  res.json({ success: true, data: result });
}

export async function reverseGeocodeHandler(req: Request, res: Response) {
  const lat = parseFloat(req.query.lat as string);
  const lng = parseFloat(req.query.lng as string);

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ success: false, error: 'lat and lng are required' });
  }

  const result = await reverseGeocode(lat, lng);
  res.json({ success: true, data: result });
}
