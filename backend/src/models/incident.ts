import { z } from 'zod';

export const LocationSchema = z.object({
  lat:      z.number(),
  lng:      z.number(),
  state:    z.string(),
  lga:      z.string(),
  address:  z.string(),
  geohash:  z.string().optional(),
  accuracy: z.enum(['exact', 'approximate', 'city-level']).default('approximate'),
});

export const IncidentSchema = z.object({
  id:                  z.string().uuid(),
  title:               z.string(),
  summary:             z.string(),
  category:            z.enum(['kidnapping','robbery','terrorism','protest','scam','shooting','bombing','accident','flood','fire','cult_violence','other']),
  severity:            z.enum(['critical','high','medium','low']),
  location:            LocationSchema,
  occurredAt:          z.string().datetime(),
  reportedAt:          z.string().datetime(),
  source:              z.enum(['news','user_report','social_media','official']),
  sourceUrl:           z.string().url().optional(),
  sourceName:          z.string().optional(),
  fatalities:          z.number().int().min(0).optional(),
  injuries:            z.number().int().min(0).optional(),
  confidenceScore:     z.number().min(0).max(1),
  corroborationCount:  z.number().int().min(1).default(1),
  isVerified:          z.boolean().default(false),
  tags:                z.array(z.string()).default([]),
  mediaUrls:           z.array(z.string()).optional(),
  rawEmbedding:        z.array(z.number()).optional(),  // pgvector field, stripped from API responses
});

export type Incident = z.infer<typeof IncidentSchema>;
export type Location = z.infer<typeof LocationSchema>;

// SQL for creating the incidents table (PostgreSQL + pgvector)
export const CREATE_INCIDENTS_TABLE_SQL = `
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
DO $$ BEGIN CREATE EXTENSION IF NOT EXISTS vector; EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'pgvector not available, skipping'; END $$;

CREATE TABLE IF NOT EXISTS incidents (
  id                  UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  title               TEXT         NOT NULL,
  summary             TEXT         NOT NULL,
  category            VARCHAR(30)  NOT NULL,
  severity            VARCHAR(10)  NOT NULL,
  lat                 DOUBLE PRECISION NOT NULL,
  lng                 DOUBLE PRECISION NOT NULL,
  state               VARCHAR(50)  NOT NULL,
  lga                 VARCHAR(100),
  address             TEXT         NOT NULL,
  geohash             VARCHAR(12),
  location_accuracy   VARCHAR(15)  DEFAULT 'approximate',
  occurred_at         TIMESTAMPTZ  NOT NULL,
  reported_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  source              VARCHAR(20)  NOT NULL,
  source_url          TEXT,
  source_name         VARCHAR(200),
  fatalities          INTEGER      DEFAULT 0,
  injuries            INTEGER      DEFAULT 0,
  confidence_score    REAL         NOT NULL DEFAULT 0.5,
  corroboration_count INTEGER      NOT NULL DEFAULT 1,
  is_verified         BOOLEAN      NOT NULL DEFAULT FALSE,
  tags                TEXT[]       DEFAULT '{}',
  media_urls          TEXT[]       DEFAULT '{}',
  embedding           TEXT,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incidents_occurred_at ON incidents (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_state       ON incidents (state);
CREATE INDEX IF NOT EXISTS idx_incidents_category    ON incidents (category);
CREATE INDEX IF NOT EXISTS idx_incidents_severity    ON incidents (severity);
CREATE INDEX IF NOT EXISTS idx_incidents_geohash     ON incidents (geohash);
CREATE INDEX IF NOT EXISTS idx_incidents_coords      ON incidents (lat, lng);
-- Vector similarity index for deduplication
CREATE INDEX IF NOT EXISTS idx_incidents_embedding   ON incidents USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
`;

export const CREATE_REPORTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS user_reports (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  title           TEXT        NOT NULL,
  description     TEXT        NOT NULL,
  category        VARCHAR(30) NOT NULL,
  lat             DOUBLE PRECISION NOT NULL,
  lng             DOUBLE PRECISION NOT NULL,
  address         TEXT        NOT NULL,
  state           VARCHAR(50),
  lga             VARCHAR(100),
  occurred_at     TIMESTAMPTZ NOT NULL,
  reporter_contact TEXT,
  media_urls      TEXT[]      DEFAULT '{}',
  status          VARCHAR(20) NOT NULL DEFAULT 'pending',
  incident_id     UUID        REFERENCES incidents(id),
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON user_reports (status);
`;
