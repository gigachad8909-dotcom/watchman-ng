import type { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../db/pool';
import { processIncident } from '../services/ai/deduplicationService';

export async function submitReport(req: Request, res: Response) {
  try {
    const {
      title, description, category, location, occurredAt, reporterContact,
    } = req.body;

    if (!title || !description || !category || !location?.lat || !location?.lng) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    // Insert into user_reports
    const reportId = uuidv4();
    await query(`
      INSERT INTO user_reports (id, title, description, category, lat, lng, address, state, lga, occurred_at, reporter_contact, status)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending')
    `, [
      reportId, title, description, category,
      location.lat, location.lng, location.address ?? '',
      location.state ?? '', location.lga ?? '',
      new Date(occurredAt).toISOString(),
      reporterContact ?? null,
    ]);

    // Auto-promote to incident if location is precise enough
    // In production you'd want human review first
    // For demo, we process it immediately with lower confidence
    const incident = {
      title,
      summary:            description.slice(0, 500),
      category,
      severity:           'medium' as const,
      location: {
        lat:      location.lat,
        lng:      location.lng,
        state:    location.state ?? 'Unknown',
        lga:      location.lga ?? '',
        address:  location.address ?? '',
        accuracy: 'exact' as const,
      },
      occurredAt:         new Date(occurredAt).toISOString(),
      source:             'user_report' as const,
      fatalities:         0,
      injuries:           0,
      confidenceScore:    0.55,
      corroborationCount: 1,
      isVerified:         false,
      tags:               ['user-report'],
    };

    const result = await processIncident(incident);

    // Link report to incident
    await query(
      `UPDATE user_reports SET incident_id = $1, status = 'reviewing' WHERE id = $2`,
      [result.id, reportId]
    );

    res.json({ success: true, data: { id: reportId, incidentId: result.id } });
  } catch (err) {
    console.error('[Reports] submitReport error:', err);
    res.status(500).json({ success: false, error: 'Failed to submit report' });
  }
}

export async function getReport(req: Request, res: Response) {
  try {
    const row = await queryOne(`SELECT * FROM user_reports WHERE id = $1`, [req.params.id]);
    if (!row) return res.status(404).json({ success: false, error: 'Report not found' });
    res.json({ success: true, data: row });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch report' });
  }
}
