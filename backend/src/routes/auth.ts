// Watchman-NG Backend - Auth Routes
import express from 'express';
import { login, getCurrentUser, register } from '../controllers/authController';
import { requireAuth, authAdmin } from '../middleware/auth';

const router = express.Router();

router.post('/login', login);
router.get('/me', requireAuth, getCurrentUser);
router.post('/register', authAdmin, register); // Admin only

export default router;
