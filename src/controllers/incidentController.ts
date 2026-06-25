import type { Request, Response } from 'express';
import { query, queryOne } from '../db/pool';
import {
  calculateAreaRiskScore,
  getRiskLevel,
  getRiskColor,
  calculateThreatVectors,
  calculateSafeTravelWindows,
} from '../utils/riskScoring';

// Simple in-memory cache for incident list
let incidentCache: { data: unknown; timestamp: number; key: string } | null = null;
const INCIDENT_CACHE_TTL = 60_000; // 1 minute

export function invalidateIncidentCache() {
  incidentCache = null;
}

function shapeRow(row: Record<string, unknown>) {
  return {
    id:                row.id,
    title:             row.title,
    summary:           row.summary,
    category:          row.category,
    severity:          row.severity,
    location: {
      lat:      row.lat,
      lng:      row.lng,
      state:    row.state,
      lga:      row.lga,
      address:  row.address,
      accuracy: row.accuracy,
    },
    occurredAt:         row.occurred_at,
    reportedAt:         row.reported_at,
    source:             row.source,
    sourceUrl:          row.source_url,
    sourceName:         row.source_name,
    fatalities:         row.fatalities,
    injuries:           row.injuries,
    confidenceScore:    row.confidence_score,
    corroborationCount: row.corroboration_count,
    isVerified:         row.is_verified,
    status:             row.status ?? 'pending',
    tags:               row.tags ?? [],
    mediaUrls:          row.media_urls ?? [],
  };
}

const SELECT = `
  id, title, summary, category, severity,
  lat, lng, state, lga, address, location_accuracy AS accuracy,
  occurred_at, reported_at, source, source_url, source_name,
  fatalities, injuries, confidence_score, corroboration_count,
  is_verified, status, tags, media_urls
`;

export async function getIncidents(req: Request, res: Response) {
  try {
    const page      = Math.max(1, parseInt(req.query.page as string) || 1);
    const pageSize  = Math.min(2000, parseInt(req.query.pageSize as string) || 50);
    const offset    = (page - 1) * pageSize;

    const wheres: string[]    = [];
    const params: unknown[]   = [];
    let   pIdx                = 1;

    if (req.query.categories) {
      const cats = (req.query.categories as string).split(',');
      wheres.push(`category = ANY($${pIdx++}::text[])`);
      params.push(cats);
    }
    if (req.query.severities) {
      const sevs = (req.query.severities as string).split(',');
      wheres.push(`severity = ANY($${pIdx++}::text[])`);
      params.push(sevs);
    }
    if (req.query.states) {
      const states = (req.query.states as string).split(',');
      wheres.push(`state = ANY($${pIdx++}::text[])`);
      params.push(states);
    }
    if (req.query.verifiedOnly === 'true') {
      wheres.push(`is_verified = TRUE`);
    }
    if (req.query.dateFrom) {
      wheres.push(`occurred_at >= $${pIdx++}`);
      params.push(req.query.dateFrom);
    }
    if (req.query.dateTo) {
      wheres.push(`occurred_at <= $${pIdx++}`);
      params.push(req.query.dateTo);
    }
    if (req.query.q) {
      wheres.push(`(title ILIKE $${pIdx} OR summary ILIKE $${pIdx} OR address ILIKE $${pIdx})`);
      params.push(`%${req.query.q}%`);
      pIdx++;
    }

    const where = wheres.length ? `WHERE ${wheres.join(' AND ')}` : '';

    const countRows = await query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM incidents ${where}`, params
    );
    const total = parseInt(countRows[0]?.count ?? '0');

    const rows = await query<Record<string, unknown>>(
      `SELECT ${SELECT} FROM incidents ${where} ORDER BY occurred_at DESC LIMIT $${pIdx} OFFSET $${pIdx + 1}`,
      [...params, pageSize, offset]
    );

    res.json({
      success: true,
      data: {
        items:    rows.map(shapeRow),
        total,
        page,
        pageSize,
        hasMore:  offset + rows.length < total,
      },
    });
  } catch (err) {
    console.error('[Incidents] getIncidents error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch incidents' });
  }
}

export async function getIncidentById(req: Request, res: Response) {
  try {
    const row = await queryOne<Record<string, unknown>>(
      `SELECT ${SELECT} FROM incidents WHERE id = $1`,
      [req.params.id]
    );
    if (!row) return res.status(404).json({ success: false, error: 'Incident not found' });
    res.json({ success: true, data: shapeRow(row) });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch incident' });
  }
}

export async function getNearbyIncidents(req: Request, res: Response) {
  try {
    const lat      = parseFloat(req.query.lat as string);
    const lng      = parseFloat(req.query.lng as string);
    const radiusKm = parseFloat(req.query.radiusKm as string) || 50;

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ success: false, error: 'lat and lng are required' });
    }

    // Use Haversine via PostgreSQL earth_distance
    const rows = await query<Record<string, unknown>>(`
      SELECT ${SELECT},
        earth_distance(ll_to_earth($1, $2), ll_to_earth(lat, lng)) / 1000 AS distance_km
      FROM incidents
      WHERE
        earth_distance(ll_to_earth($1, $2), ll_to_earth(lat, lng)) <= $3 * 1000
        AND occurred_at >= NOW() - INTERVAL '7 days'
      ORDER BY distance_km ASC
      LIMIT 50
    `, [lat, lng, radiusKm]);

    const incidents = rows.map(shapeRow);

    // Calculate risk analytics
    const riskScore = calculateAreaRiskScore(
      incidents.map(i => ({
        severity: i.severity as any,
        category: i.category as string,
        occurredAt: i.occurredAt as string,
        distance: (i as any).distance_km,
        fatalities: i.fatalities as number,
        injuries: i.injuries as number,
      }))
    );

    const threatVectors = calculateThreatVectors(
      incidents.map(i => ({
        severity: i.severity as any,
        category: i.category as string,
        occurredAt: i.occurredAt as string,
        fatalities: i.fatalities as number,
        injuries: i.injuries as number,
      }))
    );

    const travelWindows = calculateSafeTravelWindows(
      incidents.map(i => ({
        severity: i.severity as any,
        category: i.category as string,
        occurredAt: i.occurredAt as string,
        fatalities: i.fatalities as number,
        injuries: i.injuries as number,
      }))
    );

    res.json({
      success: true,
      data: {
        incidents,
        analytics: {
          riskScore,
          riskLevel: getRiskLevel(riskScore),
          riskColor: getRiskColor(riskScore),
          threatVectors,
          travelWindows,
          totalIncidents: incidents.length,
          radius: radiusKm,
          center: { lat, lng },
        },
      },
    });
  } catch (err) {
    console.error('[Incidents] getNearby error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch nearby incidents' });
  }
}
