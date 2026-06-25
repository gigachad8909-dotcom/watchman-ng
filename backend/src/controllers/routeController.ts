import type { Request, Response } from 'express';
import { query } from '../db/pool';
import {
  calculateAreaRiskScore,
  getRiskLevel,
  getRiskColor,
  calculateThreatVectors,
  calculateSafeTravelWindows,
} from '../utils/riskScoring';
import grazingCorridors from '../utils/grazingCorridors.json';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface RoutePoint {
  lat: number;
  lng: number;
}

/**
 * Generate AI brief for route analysis
 */
async function generateRouteBrief(data: {
  origin: string;
  destination: string;
  distanceKm: number;
  riskScore: number;
  incidents: any[];
  threatVectors: any;
  travelWindows: any;
}): Promise<string> {
  try {
    const incidentSummaries = data.incidents.slice(0, 10).map(i =>
      `- ${i.category}: ${i.title} (${i.severity}, ${new Date(i.occurred_at).toLocaleDateString()})`
    ).join('\n');

    const prompt = `You are a Nigerian security intelligence analyst. Generate a detailed executive brief for this route:

**Route:** ${data.origin} → ${data.destination} (${data.distanceKm} km)
**Risk Score:** ${data.riskScore}/100
**Total Incidents (7 days):** ${data.incidents.length}

**Threat Breakdown:**
${Object.entries(data.threatVectors).filter(([_, c]) => (c as number) > 0).map(([t, c]) => `- ${t}: ${c}`).join('\n')}

**Recent Incidents:**
${incidentSummaries || 'None reported'}

**Travel Windows:** ${data.travelWindows.recommendation}

Generate a 3-paragraph brief:
1. **Security Overview**: Overall safety assessment, primary threats
2. **Travel Recommendations**: Best times, precautions, checkpoints
3. **Incident Analysis**: Pattern analysis, hotspot areas along route

Write in concise, professional security language. Be direct and actionable.`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 500,
    });

    return response.choices[0]?.message?.content || 'Brief generation failed';
  } catch (err) {
    console.error('[Route] AI brief error:', err);
    return 'AI brief temporarily unavailable. Manual analysis: ' +
      `This ${data.distanceKm}km route has a risk score of ${data.riskScore}/100 with ${data.incidents.length} incidents reported. ` +
      `Primary threats include ${Object.entries(data.threatVectors).filter(([_, c]) => (c as number) > 0).map(([t]) => t).slice(0, 3).join(', ')}. ` +
      data.travelWindows.recommendation;
  }
}

/**
 * Generate AI brief for hotel area safety
 */
async function generateHotelBrief(data: {
  hotelName: string;
  city: string;
  riskScore: number;
  incidents: any[];
  threatVectors: any;
}): Promise<string> {
  try {
    const incidentSummaries = data.incidents.slice(0, 8).map(i =>
      `- ${i.category}: ${i.title} (${i.severity}, ${new Date(i.occurred_at).toLocaleDateString()})`
    ).join('\n');

    const prompt = `You are a Nigerian security intelligence analyst. Generate a detailed safety brief for this hotel location:

**Hotel:** ${data.hotelName}
**Location:** ${data.city}
**Risk Score:** ${data.riskScore}/100 (5km radius)
**Total Incidents (7 days):** ${data.incidents.length}

**Threat Breakdown:**
${Object.entries(data.threatVectors).filter(([_, c]) => (c as number) > 0).map(([t, c]) => `- ${t}: ${c}`).join('\n')}

**Recent Incidents Nearby:**
${incidentSummaries || 'None reported'}

Generate a 2-paragraph brief:
1. **Area Assessment**: Neighborhood safety, primary concerns within 5km
2. **Guest Recommendations**: Safety precautions, secure areas, travel advice for hotel guests

Write in concise, professional security language. Be direct and actionable.`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 400,
    });

    return response.choices[0]?.message?.content || 'Brief generation failed';
  } catch (err) {
    console.error('[Hotel] AI brief error:', err);
    return 'AI brief temporarily unavailable. Manual analysis: ' +
      `The 5km area around ${data.hotelName} has a risk score of ${data.riskScore}/100 with ${data.incidents.length} incidents reported. ` +
      `Primary concerns include ${Object.entries(data.threatVectors).filter(([_, c]) => (c as number) > 0).map(([t]) => t).slice(0, 3).join(', ')}.`;
  }
}

/**
 * Calculate route polyline using simple linear interpolation
 */
function generateRoutePolyline(origin: RoutePoint, destination: RoutePoint, segments = 20): RoutePoint[] {
  const points: RoutePoint[] = [];
  for (let i = 0; i <= segments; i++) {
    const ratio = i / segments;
    points.push({
      lat: origin.lat + (destination.lat - origin.lat) * ratio,
      lng: origin.lng + (destination.lng - origin.lng) * ratio,
    });
  }
  return points;
}

/**
 * Haversine distance in km
 */
function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Find incidents near a route corridor using Haversine
 */
async function findIncidentsNearRoute(
  routePoints: RoutePoint[],
  corridorWidthKm: number
): Promise<any[]> {
  const allIncidents = await query<Record<string, unknown>>(`
    SELECT
      id, title, summary, category, severity,
      lat, lng, state, lga, address, location_accuracy AS accuracy,
      occurred_at, reported_at, source, source_url, source_name,
      fatalities, injuries, confidence_score, corroboration_count,
      is_verified, status, tags, media_urls
    FROM incidents
    WHERE occurred_at >= NOW() - INTERVAL '7 days'
    ORDER BY occurred_at DESC
    LIMIT 500
  `);

  const nearbyIncidents: any[] = [];

  for (const incident of allIncidents) {
    const incidentLat = incident.lat as number;
    const incidentLng = incident.lng as number;

    let minDistance = Infinity;
    for (const point of routePoints) {
      const dist = haversineDistance(point.lat, point.lng, incidentLat, incidentLng);
      if (dist < minDistance) minDistance = dist;
    }

    if (minDistance <= corridorWidthKm) {
      nearbyIncidents.push({
        ...incident,
        location: {
          lat: incident.lat,
          lng: incident.lng,
          state: incident.state,
          lga: incident.lga,
          address: incident.address,
          accuracy: incident.accuracy,
        },
        distanceFromRoute: Math.round(minDistance * 10) / 10,
      });
    }
  }

  return nearbyIncidents.slice(0, 200);
}

/**
 * Analyze route safety with AI brief
 */
export async function analyzeRoute(req: Request, res: Response) {
  try {
    const originLat = parseFloat(req.query.originLat as string);
    const originLng = parseFloat(req.query.originLng as string);
    const destLat = parseFloat(req.query.destLat as string);
    const destLng = parseFloat(req.query.destLng as string);
    const corridorWidth = parseFloat(req.query.corridorWidth as string) || 10;
    const originName = req.query.originName as string || 'Origin';
    const destName = req.query.destName as string || 'Destination';

    if (isNaN(originLat) || isNaN(originLng) || isNaN(destLat) || isNaN(destLng)) {
      return res.status(400).json({
        success: false,
        error: 'originLat, originLng, destLat, destLng are required',
      });
    }

    const routePoints = generateRoutePolyline(
      { lat: originLat, lng: originLng },
      { lat: destLat, lng: destLng },
      20
    );

    const incidents = await findIncidentsNearRoute(routePoints, corridorWidth);

    const riskScore = calculateAreaRiskScore(
      incidents.map((i: any) => ({
        severity: i.severity,
        category: i.category,
        occurredAt: i.occurred_at,
        fatalities: i.fatalities,
        injuries: i.injuries,
      }))
    );

    const threatVectors = calculateThreatVectors(
      incidents.map((i: any) => ({
        severity: i.severity,
        category: i.category,
        occurredAt: i.occurred_at,
        fatalities: i.fatalities,
        injuries: i.injuries,
      }))
    );

    const travelWindows = calculateSafeTravelWindows(
      incidents.map((i: any) => ({
        severity: i.severity,
        category: i.category,
        occurredAt: i.occurred_at,
        fatalities: i.fatalities,
        injuries: i.injuries,
      }))
    );

    const distance = haversineDistance(originLat, originLng, destLat, destLng);

    // Generate AI brief
    const aiBrief = await generateRouteBrief({
      origin: originName,
      destination: destName,
      distanceKm: Math.round(distance * 10) / 10,
      riskScore,
      incidents,
      threatVectors,
      travelWindows,
    });

    let summary = '';
    if (riskScore >= 75) {
      summary = '🔴 HIGH RISK: This route crosses active conflict zones. Avoid if possible.';
    } else if (riskScore >= 50) {
      summary = '🟠 ELEVATED RISK: Recent incidents reported along this route. Exercise extreme caution.';
    } else if (riskScore >= 25) {
      summary = '🟡 MODERATE RISK: Some incidents reported nearby. Travel during daylight hours.';
    } else {
      summary = '🟢 LOW RISK: No major incidents reported along this route in the last 7 days.';
    }

    res.json({
      success: true,
      data: {
        route: {
          origin: { lat: originLat, lng: originLng },
          destination: { lat: destLat, lng: destLng },
          polyline: routePoints,
          distanceKm: Math.round(distance * 10) / 10,
          corridorWidthKm: corridorWidth,
        },
        risk: {
          score: riskScore,
          level: getRiskLevel(riskScore),
          color: getRiskColor(riskScore),
          summary,
        },
        incidents: incidents.slice(0, 50),
        analytics: {
          threatVectors,
          travelWindows,
          totalIncidents: incidents.length,
        },
        aiBrief,
      },
    });
  } catch (err) {
    console.error('[Route] analyzeRoute error:', err);
    res.status(500).json({ success: false, error: 'Failed to analyze route' });
  }
}

/**
 * Get hotel area safety with AI brief
 */
export async function getHotelSafety(req: Request, res: Response) {
  try {
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);
    const hotelName = req.query.hotelName as string || 'Hotel';
    const city = req.query.city as string || 'Unknown';
    const radiusKm = 5;

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ success: false, error: 'lat and lng required' });
    }

    const incidents = await query<Record<string, unknown>>(`
      SELECT
        id, title, summary, category, severity,
        lat, lng, state, lga, address,
        occurred_at, fatalities, injuries
      FROM incidents
      WHERE occurred_at >= NOW() - INTERVAL '7 days'
      ORDER BY occurred_at DESC
      LIMIT 100
    `);

    // Filter by distance
    const nearbyIncidents = incidents.filter(inc => {
      const dist = haversineDistance(lat, lng, inc.lat as number, inc.lng as number);
      return dist <= radiusKm;
    });

    const riskScore = calculateAreaRiskScore(
      nearbyIncidents.map((i: any) => ({
        severity: i.severity,
        category: i.category,
        occurredAt: i.occurred_at,
        fatalities: i.fatalities,
        injuries: i.injuries,
      }))
    );

    const threatVectors = calculateThreatVectors(
      nearbyIncidents.map((i: any) => ({
        severity: i.severity,
        category: i.category,
        occurredAt: i.occurred_at,
        fatalities: i.fatalities,
        injuries: i.injuries,
      }))
    );

    const aiBrief = await generateHotelBrief({
      hotelName,
      city,
      riskScore,
      incidents: nearbyIncidents,
      threatVectors,
    });

    res.json({
      success: true,
      data: {
        riskScore,
        riskLevel: getRiskLevel(riskScore),
        riskColor: getRiskColor(riskScore),
        incidents: nearbyIncidents,
        threatVectors,
        totalIncidents: nearbyIncidents.length,
        aiBrief,
      },
    });
  } catch (err) {
    console.error('[Hotel] safety error:', err);
    res.status(500).json({ success: false, error: 'Failed to analyze hotel safety' });
  }
}

/**
 * Get conflict zones (high-risk areas)
 */
export async function getConflictZones(req: Request, res: Response) {
  try {
    const rows = await query<Record<string, unknown>>(`
      SELECT
        state,
        lga,
        COUNT(*) as incident_count,
        AVG(lat) as center_lat,
        AVG(lng) as center_lng,
        SUM(CASE WHEN severity = 'critical' THEN 1 ELSE 0 END) as critical_count,
        SUM(fatalities) as total_fatalities
      FROM incidents
      WHERE
        occurred_at >= NOW() - INTERVAL '30 days'
        AND severity IN ('critical', 'high')
        AND category IN ('terrorism', 'kidnapping', 'armed_robbery', 'communal_violence')
      GROUP BY state, lga
      HAVING COUNT(*) >= 3
      ORDER BY incident_count DESC, total_fatalities DESC
      LIMIT 50
    `);

    const conflictZones = rows.map(row => ({
      state: row.state,
      lga: row.lga,
      center: {
        lat: row.center_lat,
        lng: row.center_lng,
      },
      incidentCount: row.incident_count,
      criticalCount: row.critical_count,
      totalFatalities: row.total_fatalities,
      riskLevel: Number(row.incident_count) >= 10 ? 'critical' : 'high',
    }));

    res.json({
      success: true,
      data: conflictZones,
    });
  } catch (err) {
    console.error('[Route] getConflictZones error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch conflict zones' });
  }
}

/**
 * Get grazing corridors (herder-farmer conflict zones)
 */
export async function getGrazingCorridors(req: Request, res: Response) {
  try {
    const incidents = await query<Record<string, unknown>>(`
      SELECT
        lat, lng, state, lga, title, occurred_at, severity
      FROM incidents
      WHERE
        category IN ('cattle_rustling', 'communal_violence')
        AND occurred_at >= NOW() - INTERVAL '30 days'
      ORDER BY occurred_at DESC
      LIMIT 100
    `);

    res.json({
      success: true,
      data: {
        corridors: grazingCorridors,
        recentIncidents: incidents,
      },
    });
  } catch (err) {
    console.error('[Route] getGrazingCorridors error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch grazing corridors' });
  }
}
