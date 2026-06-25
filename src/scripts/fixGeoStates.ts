/**
 * Fix wrong state assignments on existing incidents.
 *
 * Strategy:
 *  1. Pull ALL incidents (both 'approximate' and 'city-level' accuracy).
 *  2. For each, scan the title + address + lga for any city name in NIGERIAN_LGA_COORDS.
 *  3. If a match is found and the authoritative state differs from what's stored, fix it.
 *
 * Run: npm run fix:geo-states
 */

import 'dotenv/config';
import { query } from '../db/pool';
import { NIGERIAN_LGA_COORDS } from '../utils/nigeriaGeography';

// Build sorted entries: longest city names first to avoid partial matches
const entries = Object.entries(NIGERIAN_LGA_COORDS).sort(
  (a, b) => b[0].length - a[0].length
);

/** Scan text for any known city name; return first match */
function findCity(text: string): { city: string; state: string; lat: number; lng: number } | null {
  const lower = text.toLowerCase();
  for (const [city, data] of entries) {
    const escaped = city.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|[^a-z])${escaped}($|[^a-z])`, 'i');
    if (pattern.test(lower)) {
      return { city, ...data };
    }
  }
  return null;
}

async function run() {
  console.log('🔍  Querying all incidents…');

  const rows = await query<{
    id: string;
    state: string;
    lga: string;
    address: string;
    lat: number;
    lng: number;
    title: string;
    location_accuracy: string;
  }>(
    `SELECT id, state, lga, address, lat, lng, title, location_accuracy
     FROM incidents
     ORDER BY occurred_at DESC`
  );

  console.log(`   Found ${rows.length} incidents to check.\n`);

  let fixed = 0;
  let skipped = 0;

  for (const row of rows) {
    // Build a search string from all location-related fields
    const searchText = [row.lga, row.address, row.title].filter(Boolean).join(' ');
    const match = findCity(searchText);

    if (!match) { skipped++; continue; }
    if (match.state === row.state) { skipped++; continue; }

    console.log(`  ✏️  "${row.title.slice(0, 70)}"`);
    console.log(`       city=${match.city}  stored=${row.state}  correct=${match.state}  accuracy=${row.location_accuracy}`);

    await query(
      `UPDATE incidents
       SET state = $1, lat = $2, lng = $3, location_accuracy = 'approximate', updated_at = NOW()
       WHERE id = $4`,
      [match.state, match.lat, match.lng, row.id]
    );

    fixed++;
  }

  console.log(`\n✅  Done — fixed ${fixed} incidents, skipped ${skipped}.`);
  process.exit(0);
}

run().catch(err => {
  console.error('❌  Error:', err);
  process.exit(1);
});
