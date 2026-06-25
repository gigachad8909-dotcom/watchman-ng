/**
 * One-time dedup: find and merge duplicate incidents already in the DB.
 *
 * Strategy (no pgvector required — runs on plain text):
 *  1. Group incidents by category + state.
 *  2. Within each group, compare incidents within a 72-hour window.
 *  3. If ≥3 significant words overlap between titles → treat as duplicate.
 *  4. Keep the incident with the highest confidence score (or earliest if tied).
 *  5. Merge duplicates: increment winner's corroboration_count, delete losers.
 *
 * Run: npm run fix:dedup
 */

import 'dotenv/config';
import { query } from '../db/pool';

interface Row {
  id: string;
  title: string;
  category: string;
  state: string;
  occurred_at: Date;
  confidence_score: number;
  corroboration_count: number;
  source_url: string | null;
}

const STOP_WORDS = new Set([
  'a','an','the','in','of','on','at','to','and','or','is','are','was','were',
  'with','for','from','that','this','by','as','been','be','has','have','had',
  'not','no','he','she','it','they','we','you','who','his','her','its','their',
  'after','before','into','about','over','under','than',
]);

function keywords(title: string): Set<string> {
  return new Set(
    title.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 3 && !STOP_WORDS.has(w))
  );
}

function similarity(a: string, b: string): number {
  const ka = keywords(a);
  const kb = keywords(b);
  if (!ka.size || !kb.size) return 0;
  let shared = 0;
  for (const w of ka) if (kb.has(w)) shared++;
  return shared / Math.min(ka.size, kb.size);
}

async function run() {
  console.log('🔍  Loading all incidents…');
  const rows = await query<Row>(
    `SELECT id, title, category, state, occurred_at, confidence_score, corroboration_count, source_url
     FROM incidents
     ORDER BY category, state, occurred_at ASC`
  );
  console.log(`   Loaded ${rows.length} incidents.\n`);

  const WINDOW_MS    = 72 * 3600 * 1000;
  const SIM_THRESHOLD = 0.45; // ≥45% keyword overlap → likely same event

  const toDelete  = new Set<string>();
  const winnerCorr: Map<string, number> = new Map(); // id → extra corroboration to add

  // Group by category + state for efficiency
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const k = `${r.category}|${r.state}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }

  for (const group of groups.values()) {
    for (let i = 0; i < group.length; i++) {
      if (toDelete.has(group[i].id)) continue;

      for (let j = i + 1; j < group.length; j++) {
        if (toDelete.has(group[j].id)) continue;

        const a = group[i];
        const b = group[j];

        // Only compare within 72h window
        const diff = Math.abs(
          new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
        );
        if (diff > WINDOW_MS) continue;

        const sim = similarity(a.title, b.title);
        if (sim < SIM_THRESHOLD) continue;

        // Pick winner: higher confidence, or if equal, higher corroboration
        const winner = a.confidence_score >= b.confidence_score ? a : b;
        const loser  = winner === a ? b : a;

        console.log(`  🔁  Duplicate (sim=${(sim * 100).toFixed(0)}%):`);
        console.log(`       KEEP   [${winner.id}] "${winner.title.slice(0, 70)}"`);
        console.log(`       REMOVE [${loser.id}]  "${loser.title.slice(0, 70)}"\n`);

        toDelete.add(loser.id);
        winnerCorr.set(winner.id, (winnerCorr.get(winner.id) ?? 0) + loser.corroboration_count);
      }
    }
  }

  if (toDelete.size === 0) {
    console.log('✅  No duplicates found. Database is clean.');
    process.exit(0);
  }

  console.log(`\n📊  Found ${toDelete.size} duplicates. Merging…\n`);

  // Update winners' corroboration counts
  for (const [id, extra] of winnerCorr) {
    await query(
      `UPDATE incidents SET corroboration_count = corroboration_count + $1, updated_at = NOW() WHERE id = $2`,
      [extra, id]
    );
  }

  // Delete losers
  const ids = [...toDelete];
  await query(`DELETE FROM incidents WHERE id = ANY($1::uuid[])`, [ids]);

  console.log(`✅  Merged ${toDelete.size} duplicate incidents.`);
  process.exit(0);
}

run().catch(err => {
  console.error('❌  Error:', err);
  process.exit(1);
});
