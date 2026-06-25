import { Router } from 'express';
import { getDailyBrief } from '../controllers/briefController';

const router = Router();
router.get('/', getDailyBrief);

export default router;
