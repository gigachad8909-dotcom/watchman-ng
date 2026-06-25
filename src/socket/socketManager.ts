import { Server as HttpServer } from 'http';
import { Server as IOServer, Socket } from 'socket.io';
import { registerSubscriber, removeSubscriber } from '../services/alerts/alertService';
import { queryOne } from '../db/pool';

let io: IOServer | null = null;

export function initSocket(httpServer: HttpServer): IOServer {
  io = new IOServer(httpServer, {
    cors: {
      origin:  process.env.CORS_ORIGIN ?? 'http://localhost:3000',
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket: Socket) => {
    console.info(`[Socket] Client connected: ${socket.id}`);

    // Client registers location for proximity alerts
    socket.on('alerts:subscribe', ({ lat, lng, radiusKm }: {
      lat: number; lng: number; radiusKm: number;
    }) => {
      registerSubscriber(socket.id, lat, lng, radiusKm ?? 50);
      console.info(`[Socket] ${socket.id} subscribed at (${lat.toFixed(3)}, ${lng.toFixed(3)}) r=${radiusKm}km`);
    });

    socket.on('disconnect', () => {
      removeSubscriber(socket.id);
      console.info(`[Socket] Client disconnected: ${socket.id}`);
    });
  });

  console.info('[Socket] Server initialized');
  return io;
}

export function getIO(): IOServer | null {
  return io;
}

/** Fetch incident from DB and broadcast to all connected clients */
export async function emitIncidentCreated(incidentId: string): Promise<void> {
  if (!io) return;
  const incident = await queryOne(`
    SELECT
      id, title, summary, category, severity,
      lat, lng, state, lga, address, location_accuracy AS accuracy,
      occurred_at AS "occurredAt", reported_at AS "reportedAt",
      source, source_url AS "sourceUrl", source_name AS "sourceName",
      fatalities, injuries, confidence_score AS "confidenceScore",
      corroboration_count AS "corroborationCount",
      is_verified AS "isVerified", tags
    FROM incidents WHERE id = $1
  `, [incidentId]);

  if (!incident) return;

  // Reshape to API format
  const shaped = shapeIncident(incident as Record<string, unknown>);
  io.emit('incident:new', shaped);

  // Also dispatch proximity alerts
  const { dispatchAlerts } = await import('../services/alerts/alertService');
  dispatchAlerts(shaped as Parameters<typeof dispatchAlerts>[0]);
}

function shapeIncident(row: Record<string, unknown>) {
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
    occurredAt:        row.occurredAt,
    reportedAt:        row.reportedAt,
    source:            row.source,
    sourceUrl:         row.sourceUrl,
    sourceName:        row.sourceName,
    fatalities:        row.fatalities,
    injuries:          row.injuries,
    confidenceScore:   row.confidenceScore,
    corroborationCount: row.corroborationCount,
    isVerified:        row.isVerified,
    tags:              row.tags ?? [],
  };
}
