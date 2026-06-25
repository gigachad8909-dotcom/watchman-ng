import { Router } from 'express';
import { getEmergencyContacts } from '../controllers/emergencyController';

const router = Router();

// GET /api/emergency - Get all emergency contacts
// GET /api/emergency/:state - Get emergency contacts for specific state
router.get('/:state?', getEmergencyContacts);

export default router;
