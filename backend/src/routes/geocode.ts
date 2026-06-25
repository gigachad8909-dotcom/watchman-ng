import { Router } from 'express';
import { forwardGeocode, reverseGeocodeHandler } from '../controllers/geocodeController';

const router = Router();

router.get('/',         forwardGeocode);
router.get('/reverse',  reverseGeocodeHandler);

export default router;
