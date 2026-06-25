import http from 'http';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';

import { initSocket } from './socket/socketManager';
import { startScraper } from './services/scraper/newsScraper';
import { apiLimiter } from './middleware/rateLimiter';
import { ensureBriefsCacheTable, startBriefScheduler } from './services/cache/briefCacheService';

import incidentRoutes from './routes/incidents';
import reportRoutes   from './routes/reports';
import geocodeRoutes  from './routes/geocode';
import briefRoutes    from './routes/brief';
import exportRoutes   from './routes/export';
import routeRoutes    from './routes/route';
import emergencyRoutes from './routes/emergency';
import personnelRoutes from './routes/personnelRoutes';
import hotelsRoutes from './routes/hotelsRoutes';

const PORT = parseInt(process.env.PORT ?? '4000');
const ENV  = process.env.NODE_ENV ?? 'development';

// Ensure upload directory exists
const uploadDir = process.env.UPLOAD_DIR ?? './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const app    = express();
const server = http.createServer(app);

// Middleware
app.use(helmet({
  contentSecurityPolicy: false,
}));
app.use(cors({
  origin:      process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  credentials: true,
}));
app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(ENV === 'production' ? 'combined' : 'dev'));
app.use('/api', apiLimiter);

// Static file serving (uploads)
app.use('/uploads', express.static(path.resolve(uploadDir)));

// API Routes
app.use('/api/incidents', incidentRoutes);
app.use('/api/reports',   reportRoutes);
app.use('/api/geocode',   geocodeRoutes);
app.use('/api/brief',     briefRoutes);
app.use('/api/export',    exportRoutes);
app.use('/api/route',     routeRoutes);
app.use('/api/emergency', emergencyRoutes);
app.use('/api/personnel', personnelRoutes);
app.use('/api/hotels', hotelsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    version: '1.0.0',
    env: ENV,
    uptime: process.uptime(),
  });
});

// 404 handler
app.use('/api/*', (_req, res) => {
  res.status(404).json({ success: false, error: 'API endpoint not found' });
});

// Global error handler
app.use((err: any, _req: any, res: any, _next: any) => {
  console.error('[Error]', err);
  res.status(err.status ?? 500).json({
    success: false,
    error: err.message ?? 'Internal server error',
  });
});

// Initialize Socket.IO
initSocket(server);

// Start background services
ensureBriefsCacheTable().then(() => {
  startBriefScheduler();
  startScraper();
});

// Start server
server.listen(PORT, () => {
  console.log(`
  ┌───────────────────────────────────────────┐
  │         Watchman NG – Backend v1.0          │
  │───────────────────────────────────────────│
  │  Server:    http://localhost:${PORT}             │
  │  Env:       ${ENV}                      │
  └───────────────────────────────────────────┘
  `);
});
