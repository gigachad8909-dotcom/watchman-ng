/**
 * ACLED Historical Data Seeder
 *
 * Imports historical security incidents for Nigeria from the ACLED API
 * (Armed Conflict Location & Event Data Project — free for research).
 *
 * Usage:
 *   npm run seed:acled --prefix backend
 *
 * Requirements:
 *   ACLED_API_KEY=<your key>   (register free at https://developer.acleddata.com)
 *   ACLED_EMAIL=<your email>
 *
 * Optional env vars:
 *   ACLED_YEAR_FROM=2022       (default: 2022)
 *   ACLED_YEAR_TO=2025         (default: current year)
 *   ACLED_LIMIT=5000           (records per page, max 10000)
 *   ACLED_DRY_RUN=true         (print stats without inserting)
 */

import 'dotenv/config';
import axios from 'axios';
import { query, queryOne } from '../db/pool';
import { generateEmbedding } from '../services/ai/extractionService';
import { findDuplicate, insertIncident } from '../services/ai/deduplicationService';
import type { Location } from '../models/incident';

// ── ACLED event-type → our category ─────────────────────────────────────────
const ACLED_CATEGORY_MAP: Record<string, string> = {
  'Battles':                                    'terrorism',
  'Violence against civilians':                  'kidnapping',
  'Explosions/Remote violence':                  'bombing',
  'Riots':                                       'protest',
  'Protests':                                    'protest',
  'Strategic developments':                      'other',
  'Armed clash':                                 'terrorism',
  'Government regains territory':                'other',
  'Non-state actor overtakes territory':         'terrorism',
  'Abduction/forced disappearance':              'kidnapping',
  'Attack':                                      'shooting',
  'Looting/property destruction':                'robbery',
  'Peaceful protest':                            'protest',
  'Excessive force against protesters':          'protest',
  'Mob violence':                                'cult_violence',
  'Grenade':                                     'bombing',
  'Air/drone strike':                            'terrorism',
  'Shelling/artillery/missile attack':           'terrorism',
  'Remote explosive/landmine/IED':               'bombing',
  'Chemical weapon':                             'terrorism',
  'Disrupted weapons use':                       'other',
  'Agreement':                                   'other',
  'Arrests':                                     'other',
  'Change to group/activity':                    'other',
  'Headquarters or base established':            'other',
  'Peaceful protest (large)':                    'protest',
};

// ── ACLED fatality-based severity mapping ───────────────────────────────────
function classifySeverity(fatalities: number): 'critical' | 'high' | 'medium' | 'low' {
  if (fatalities >= 10) return 'critical';
  if (fatalities >= 3)  return 'high';
  if (fatalities >= 1)  return 'medium';
  return 'low';
}

interface AcledEvent {
  data_id:       string;
  event_date:    string;   // YYYY-MM-DD
  event_type:    string;
  sub_event_type: string;
  actor1:        string;
  actor2:        string;
  country:       string;
  admin1:        string;   // state
  admin2:        string;   // LGA
  location:      string;   // town/city
  latitude:      string;
  longitude:     string;
  fatalities:    string;
  notes:         string;   // description
  source:        string;   // news source name
  source_scale:  string;
}

interface AcledResponse {
  status: number;
  success: boolean;
  count:   number;
  data:    AcledEvent[];
}

const ACLED_BASE = 'https://api.acleddata.com/acled/read';
const DRY_RUN    = process.env.ACLED_DRY_RUN === 'true';
const PAGE_LIMIT = Math.min(parseInt(process.env.ACLED_LIMIT ?? '5000', 10), 10000);

// Default: last 60 days (overridable via ACLED_DATE_FROM / ACLED_DATE_TO)
const defaultFrom = new Date(Date.now() - 60 * 86_400_000);
const DATE_FROM   = process.env.ACLED_DATE_FROM ?? defaultFrom.toISOString().slice(0, 10);
const DATE_TO     = process.env.ACLED_DATE_TO   ?? new Date().toISOString().slice(0, 10);

async function fetchPage(page: number): Promise<AcledEvent[]> {
  const key   = process.env.ACLED_API_KEY;
  const email = process.env.ACLED_EMAIL;
  if (!key || !email) {
    throw new Error('ACLED_API_KEY and ACLED_EMAIL must be set in .env');
  }

  const { data } = await axios.get<AcledResponse>(ACLED_BASE, {
    params: {
      key,
      email,
      country:    'Nigeria',
      event_date: `${DATE_FROM}|${DATE_TO}`,
      event_date_where: 'BETWEEN',
      limit:      PAGE_LIMIT,
      page,
      fields:     'data_id|event_date|event_type|sub_event_type|actor1|actor2|admin1|admin2|location|latitude|longitude|fatalities|notes|source|source_scale',
    },
    timeout: 30000,
  });

  if (!data.success) throw new Error(`ACLED API error: ${JSON.stringify(data)}`);
  return data.data ?? [];
}

async function processEvent(ev: AcledEvent): Promise<'inserted' | 'skipped' | 'duplicate'> {
  const fatalities = parseInt(ev.fatalities, 10) || 0;
  const category   = (ACLED_CATEGORY_MAP[ev.event_type] ?? ACLED_CATEGORY_MAP[ev.sub_event_type] ?? 'other') as any;
  const severity   = classifySeverity(fatalities);
  const occurredAt = new Date(ev.event_date).toISOString();

  const title   = ev.notes?.split('.')[0]?.trim().slice(0, 200) || `${ev.event_type} in ${ev.location}, ${ev.admin1}`;
  const summary = ev.notes?.trim().slice(0, 1000) || title;

  // ACLED already provides precise coordinates — build location directly
  const lat = parseFloat(ev.latitude);
  const lng = parseFloat(ev.longitude);
  if (isNaN(lat) || isNaN(lng)) return 'skipped';

  const location: Location = {
    lat,
    lng,
    state:    ev.admin1 || 'Unknown',
    lga:      ev.admin2 || ev.location || '',
    address:  [ev.location, ev.admin2, ev.admin1].filter(Boolean).join(', '),
    accuracy: 'exact' as const,
  };

  const incident = {
    title,
    summary,
    category,
    severity,
    location,
    occurredAt,
    source:             'news' as const,
    sourceUrl:          `https://acleddata.com/data-export-tool/?var=data_id:${ev.data_id}`,
    sourceName:         ev.source || 'ACLED',
    fatalities,
    injuries:           0,
    confidenceScore:    0.82,  // ACLED is curated — high baseline
    corroborationCount: 1,
    isVerified:         true,  // ACLED is research-grade data
    tags:               [ev.event_type.toLowerCase().replace(/\//g, '_'), 'acled', 'historical'],
  };

  if (DRY_RUN) return 'inserted';

  // Lightweight dedup: skip if exact ACLED data_id URL already stored
  const existing = await queryOne<{ id: string }>(
    `SELECT id FROM incidents WHERE source_url LIKE $1 LIMIT 1`,
    [`%data_id:${ev.data_id}%`]
  );
  if (existing) return 'duplicate';

  const embeddingText = `${title}. ${summary.slice(0, 300)}. ${location.state}.`;
  const embedding = await generateEmbedding(embeddingText);

  const semDup = await findDuplicate(incident, embedding);
  if (semDup) return 'duplicate';

  await insertIncident(incident, embedding);
  return 'inserted';
}

async function main() {
  console.log(`\n🛡  Watchman ACLED Seeder`);
  console.log(`   Date range: ${DATE_FROM} → ${DATE_TO} | Page size: ${PAGE_LIMIT} | Dry run: ${DRY_RUN}`);
  console.log(`   Register for a free key at: https://developer.acleddata.com\n`);

  let page = 1;
  let totalInserted = 0;
  let totalDuplicate = 0;
  let totalSkipped = 0;
  let totalFetched = 0;

  while (true) {
    process.stdout.write(`   Fetching page ${page}... `);
    let events: AcledEvent[];
    try {
      events = await fetchPage(page);
    } catch (err: any) {
      console.error(`\n   ❌ ${err.message}`);
      break;
    }

    if (events.length === 0) {
      console.log('done.\n');
      break;
    }

    totalFetched += events.length;
    console.log(`${events.length} events`);

    for (const ev of events) {
      try {
        const result = await processEvent(ev);
        if (result === 'inserted')  totalInserted++;
        if (result === 'duplicate') totalDuplicate++;
        if (result === 'skipped')   totalSkipped++;
      } catch (err: any) {
        totalSkipped++;
      }

      // Respect rate limits — ACLED allows ~1req/s for free tier
      await new Promise(r => setTimeout(r, 120));
    }

    console.log(`   ✓ Page ${page}: +${totalInserted} inserted, ${totalDuplicate} dupes, ${totalSkipped} skipped`);

    if (events.length < PAGE_LIMIT) break;
    page++;
    await new Promise(r => setTimeout(r, 1000));
  }

  console.log(`\n   ── Final tally ──────────────────────────────`);
  console.log(`   Fetched:   ${totalFetched}`);
  console.log(`   Inserted:  ${totalInserted}`);
  console.log(`   Duplicates:${totalDuplicate}`);
  console.log(`   Skipped:   ${totalSkipped}`);
  console.log(`   ─────────────────────────────────────────────\n`);

  process.exit(0);
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
