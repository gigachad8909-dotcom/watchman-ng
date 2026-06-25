import { Router, Request, Response } from 'express';
import { getIncidents, getIncidentById, getNearbyIncidents } from '../controllers/incidentController';
import { query } from '../db/pool';

const router = Router();

router.get('/',        getIncidents);
router.get('/nearby',  getNearbyIncidents);
router.get('/:id',     getIncidentById);

// PATCH /api/incidents/:id/status — update incident status
router.patch('/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const validStatuses = ['breaking', 'developing', 'confirmed', 'resolved', 'false_alarm'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }
    await query('UPDATE incidents SET status = $1, updated_at = NOW() WHERE id = $2', [status, id]);
    res.json({ success: true, data: { id, status } });
  } catch (err) {
    console.error('[Incidents] updateStatus error:', err);
    res.status(500).json({ success: false, error: 'Failed to update status' });
  }
});

export default router;
