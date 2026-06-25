import { Router } from 'express';
import { analyzeRoute, getConflictZones, getGrazingCorridors, getHotelSafety } from '../controllers/routeController';

const router = Router();

// GET /api/route/analyze - Analyze route safety
router.get('/analyze', analyzeRoute);

// GET /api/route/hotel-safety - Get hotel area safety
router.get('/hotel-safety', getHotelSafety);

// GET /api/route/conflict-zones - Get high-risk conflict areas
router.get('/conflict-zones', getConflictZones);

// GET /api/route/grazing-corridors - Get herder-farmer conflict zones
router.get('/grazing-corridors', getGrazingCorridors);

export default router;
