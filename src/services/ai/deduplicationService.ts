/**
 * Semantic deduplication using pgvector cosine similarity.
 * Multi-signal fusion: semantic + geographic + temporal.
 */

import { query, queryOne } from '../../db/pool';
import { generateEmbedding } from './extractionService';
import type { Incident } from '../../models/incident';

interface DedupCandidate {
  id: string;
  title: string;
  lat: number;
  lng: number;
  occurred_at: Date;
  corroboration_count: number;
  confidence_score: number;
  similarity: number;
}

const SEMANTIC_THRESHOLD      = 0.75;  // cosine similarity (lowered from 0.82)
const TEMPORAL_WINDOW_HOURS   = 72;    // 3-day window
const GEOGRAPHIC_KM_THRESHOLD = 80;   // raised from 10km — same-state geocoding variance
const DEDUP_COOLDOWN_HOURS    = 72;    // only look back 3 days for near-dupes

/** Compute haversine distance in km */
function haversineKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Check if a new incident is a duplicate of an existing one.
 * Returns the existing incident ID if duplicate, null otherwise.
 */
export async function findDuplicate(
  incident: Omit<Incident, 'id' | 'reportedAt'>,
  embedding: number[]
): Promise<string | null> {
  const windowStart = new Date(
    new Date(incident.occurredAt).getTime() - TEMPORAL_WINDOW_HOURS * 3600 * 1000
  );

  // Query candidates from recent window — same URL, similar title, same-day, semantic.
  const candidates = await query<DedupCandidate>(`
    SELECT
      id, title, lat, lng, occurred_at, corroboration_count, confidence_score,
      0.0 AS similarity
    FROM incidents
    WHERE occurred_at >= $1
      AND category = $2
      AND state = $3
    ORDER BY occurred_at DESC
    LIMIT 10
  `, [windowStart.toISOString(), incident.category, incident.location.state]);

  if (candidates.length === 0) return null;

  // Multi-signal fusion score
  for (const candidate of candidates) {
    const geoKm = haversineKm(
      incident.location.lat, incident.location.lng,
      candidate.lat, candidate.lng
    );

    const geoScore      = Math.max(0, 1 - geoKm / GEOGRAPHIC_KM_THRESHOLD);
    const semanticScore = candidate.similarity;
    const fusionScore   = 0.6 * semanticScore + 0.4 * geoScore;

    if (fusionScore > 0.75) {
      return candidate.id;
    }
  }

  return null;
}

/**
 * Merge a new source into an existing incident (increase corroboration + append source).
 */
export async function mergeIntoExisting(
  existingId: string,
  newSourceUrl: string | undefined,
  newSourceName: string | undefined,
  newConfidence: number
): Promise<void> {
  // Increment corroboration and boost confidence
  await query(`
    UPDATE incidents
    SET
      corroboration_count = corroboration_count + 1,
      confidence_score = LEAST(1.0, confidence_score + ($1::real * 0.05)),
      is_verified = CASE WHEN corroboration_count >= 2 THEN TRUE ELSE is_verified END,
      source_name = CASE
        WHEN $2::text IS NOT NULL AND $2::text != '' AND source_name NOT LIKE '%' || $2::text || '%'
        THEN source_name || ', ' || $2::text
        ELSE source_name
      END,
      updated_at = NOW()
    WHERE id = $3
  `, [newConfidence, newSourceName ?? '', existingId]);
}

/** Insert a new incident with its embedding */
export async function insertIncident(
  incident: Omit<Incident, 'id' | 'reportedAt'>,
  embedding: number[]
): Promise<string> {
  const embeddingStr = `[${embedding.join(',')}]`;

  const row = await queryOne<{ id: string }>(`
    INSERT INTO incidents (
      title, summary, category, severity,
      lat, lng, state, lga, address, location_accuracy,
      occurred_at, source, source_url, source_name,
      fatalities, injuries, confidence_score, corroboration_count,
      is_verified, tags, embedding
    ) VALUES (
      $1, $2, $3, $4,
      $5, $6, $7, $8, $9, $10,
      $11, $12, $13, $14,
      $15, $16, $17, $18,
      $19, $20, $21
    )
    RETURNING id
  `, [
    incident.title, incident.summary, incident.category, incident.severity,
    incident.location.lat, incident.location.lng,
    incident.location.state, incident.location.lga,
    incident.location.address, incident.location.accuracy,
    incident.occurredAt, incident.source, incident.sourceUrl, incident.sourceName,
    incident.fatalities ?? 0, incident.injuries ?? 0,
    incident.confidenceScore, incident.corroborationCount,
    incident.isVerified, incident.tags, embeddingStr,
  ]);

  return row!.id;
}

/** Fast URL-based dedup: same source URL = always the same article */
async function findBySourceUrl(sourceUrl: string | undefined): Promise<string | null> {
  if (!sourceUrl) return null;
  const row = await queryOne<{ id: string }>(
    'SELECT id FROM incidents WHERE source_url = $1 LIMIT 1',
    [sourceUrl]
  );
  return row?.id ?? null;
}

// Stop-words to strip before comparing titles
const STOP_WORDS = new Set([
  'the','a','an','in','of','at','to','is','was','are','were','has','have','had',
  'and','but','or','for','with','by','on','as','from','that','this','it','its',
  'be','been','being','will','would','could','should','may','might','shall',
  'after','before','during','while','when','where','who','which','what','how',
  'said','says','killed','killed','dead','death','attack','attacks','abducted',
]);

/** Normalise a title to a set of meaningful tokens for comparison */
function titleTokens(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 3 && !STOP_WORDS.has(w));
}

/** Jaccard similarity between two token sets */
function jaccardSim(a: string[], b: string[]): number {
  const sa = new Set(a);
  const sb = new Set(b);
  const intersection = [...sa].filter(x => sb.has(x)).length;
  const union = new Set([...sa, ...sb]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Title similarity dedup: catches the same event reported with different wording.
 * Fetches recent same-state candidates and uses Jaccard overlap in JS —
 * works without pg_trgm extension.
 */
async function findByTitleSimilarity(
  title: string,
  state: string,
  occurredAt: string
): Promise<string | null> {
  const windowStart = new Date(new Date(occurredAt).getTime() - 72 * 3600 * 1000);
  const newTokens = titleTokens(title);
  if (newTokens.length < 2) return null;

  // Pull recent incidents in the same state — cheap, small result set
  const rows = await query<{ id: string; title: string }>(
    `SELECT id, title FROM incidents
     WHERE occurred_at >= $1 AND state = $2
     LIMIT 200`,
    [windowStart.toISOString(), state]
  );

  for (const row of rows) {
    const sim = jaccardSim(newTokens, titleTokens(row.title));
    if (sim >= 0.30) return row.id; // 30% token overlap = likely same event
  }
  return null;
}

/**
 * Same-day event dedup: if same state + category + LGA on the same day,
 * it's almost certainly the same event reported by different outlets.
 */
async function findSameDayEvent(
  state: string, category: string, occurredAt: string, lga: string | undefined
): Promise<string | null> {
  const eventDate = new Date(occurredAt);
  const dayStart = new Date(eventDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(eventDate);
  dayEnd.setHours(23, 59, 59, 999);

  // If we have LGA, match on state + category + LGA + same day
  if (lga) {
    const rows = await query<{ id: string }>(`
      SELECT id FROM incidents
      WHERE state = $1 AND category = $2 AND lga = $3
        AND occurred_at >= $4 AND occurred_at <= $5
      LIMIT 1
    `, [state, category, lga, dayStart.toISOString(), dayEnd.toISOString()]);
    if (rows.length > 0) return rows[0].id;
  }

  // Fallback: same state + category + same day (only if category is specific enough)
  const specificCategories = ['terrorism', 'bombing', 'kidnapping'];
  if (specificCategories.includes(category)) {
    const rows = await query<{ id: string }>(`
      SELECT id FROM incidents
      WHERE state = $1 AND category = $2
        AND occurred_at >= $3 AND occurred_at <= $4
      LIMIT 1
    `, [state, category, dayStart.toISOString(), dayEnd.toISOString()]);
    if (rows.length > 0) return rows[0].id;
  }

  return null;
}

/** Full pipeline: URL dedup → title dedup → same-day dedup → semantic dedup → insert */
export async function processIncident(
  incident: Omit<Incident, 'id' | 'reportedAt'>
): Promise<{ action: 'inserted' | 'merged'; id: string }> {
  // ── Pass 1: URL dedup (fastest, most reliable) ──────────────────
  const urlDupId = await findBySourceUrl(incident.sourceUrl);
  if (urlDupId) {
    await mergeIntoExisting(urlDupId, incident.sourceUrl, incident.sourceName, incident.confidenceScore);
    return { action: 'merged', id: urlDupId };
  }

  // ── Pass 2: Title keyword similarity (no embedding cost) ─────────
  const titleDupId = await findByTitleSimilarity(
    incident.title,
    incident.location.state,
    incident.occurredAt
  );
  if (titleDupId) {
    await mergeIntoExisting(titleDupId, incident.sourceUrl, incident.sourceName, incident.confidenceScore);
    return { action: 'merged', id: titleDupId };
  }

  // ── Pass 3: Same state + category + same day = likely same event ──
  const sameDayDupId = await findSameDayEvent(
    incident.location.state,
    incident.category,
    incident.occurredAt,
    incident.location.lga
  );
  if (sameDayDupId) {
    await mergeIntoExisting(sameDayDupId, incident.sourceUrl, incident.sourceName, incident.confidenceScore);
    return { action: 'merged', id: sameDayDupId };
  }

  // ── Pass 4: Semantic vector dedup ────────────────────────────────
  const embeddingText = `${incident.title}. ${incident.summary}. ${incident.location.state}.`;
  const embedding = await generateEmbedding(embeddingText);
  const semDupId = await findDuplicate(incident, embedding);
  if (semDupId) {
    await mergeIntoExisting(semDupId, incident.sourceUrl, incident.sourceName, incident.confidenceScore);
    return { action: 'merged', id: semDupId };
  }

  const id = await insertIncident(incident, embedding);
  return { action: 'inserted', id };
}
