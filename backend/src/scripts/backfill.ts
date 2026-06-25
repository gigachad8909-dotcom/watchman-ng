/**
 * THE WATCHMAN — High-Concurrency 5-Month Backfill
 * 
 * Runs 50 concurrent RSS fetchers, queues articles, then processes
 * through AI extraction with max throughput.
 * 
 * All processed URLs are cached to disk — moving to another machine
 * preserves the cache so you never re-extract the same article.
 * 
 * Usage: npm run backfill --prefix backend
 */

import 'dotenv/config';
import Parser from 'rss-parser';
import fs from 'fs';
import path from 'path';
import { extractIncidentFromArticle, type RawArticle } from '../services/ai/extractionService';
import { processIncident } from '../services/ai/deduplicationService';

// ── Config ───────────────────────────────────────────────────────────────────
const CONCURRENCY = 50;  // Concurrent RSS fetchers
const AI_CONCURRENCY = 50; // 50 concurrent AI extraction calls
const AI_DELAY_MS = 200; // 200ms between calls per worker = high throughput

// ── Progress & Cache (persisted to disk) ─────────────────────────────────────
const PROGRESS_FILE = path.resolve(__dirname, '../../../.backfill_progress.json');
const URL_CACHE_FILE = path.resolve(__dirname, '../../../.url_cache.json');

interface Progress {
  completedQueries: string[];
  totalExtracted: number;
  totalInserted: number;
  startedAt: string;
}

function loadProgress(): Progress {
  try { if (fs.existsSync(PROGRESS_FILE)) return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf-8')); } catch {}
  return { completedQueries: [], totalExtracted: 0, totalInserted: 0, startedAt: new Date().toISOString() };
}
function saveProgress(p: Progress) { fs.writeFileSync(PROGRESS_FILE, JSON.stringify(p, null, 2)); }

function loadUrlCache(): Set<string> {
  try { if (fs.existsSync(URL_CACHE_FILE)) return new Set(JSON.parse(fs.readFileSync(URL_CACHE_FILE, 'utf-8'))); } catch {}
  return new Set();
}
function saveUrlCache(urls: Set<string>) { fs.writeFileSync(URL_CACHE_FILE, JSON.stringify([...urls].slice(-200000))); }

const processedUrls = loadUrlCache();
const progress = loadProgress();

// ── RSS Parser ───────────────────────────────────────────────────────────────
const rssParser = new Parser({
  headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' },
  timeout: 15000,
});

// ── Keywords & Date Ranges ───────────────────────────────────────────────────
const KEYWORDS = [
  'Nigeria+attack+killed', 'Nigeria+kidnapping+abducted', 'Nigeria+bandits+attack',
  'Nigeria+Boko+Haram+attack', 'Nigeria+ISWAP+military', 'Nigeria+robbery+armed',
  'Nigeria+shooting+gunmen', 'Nigeria+bomb+explosion', 'Nigeria+herdsmen+farmers+killed',
  'Nigeria+cult+violence', 'Nigeria+protest+police', 'Nigeria+kidnap+ransom',
  'Nigeria+security+forces+killed', 'Nigeria+communal+clash', 'Nigeria+militants+Niger+Delta',
  'Nigeria+accident+dead', 'Nigeria+flood+displaced', 'Nigeria+fire+killed',
  'Nigeria+Zamfara+bandits', 'Nigeria+Kaduna+attack', 'Nigeria+Plateau+crisis',
  'Nigeria+Borno+insurgents', 'Nigeria+Katsina+bandits', 'Nigeria+Oyo+violence',
  'Nigeria+Rivers+cult', 'Nigeria+Imo+ESN+attack', 'Nigeria+Enugu+kidnap',
  'Nigeria+military+neutralized', 'Nigeria+police+arrest', 'Nigeria+armed+robbery+bank',
  // Additional keywords for broader coverage
  'Nigeria+massacre+village', 'Nigeria+ambush+soldiers', 'Nigeria+hostage+rescue',
  'Nigeria+suicide+bomber', 'Nigeria+IED+troops', 'Nigeria+abduction+school',
  'Nigeria+ritual+killing', 'Nigeria+pipeline+vandalism', 'Nigeria+sea+piracy',
  'Nigeria+mob+justice+lynching', 'Nigeria+electoral+violence', 'Nigeria+land+dispute+killed',
  'Nigeria+herder+attack+community', 'Nigeria+bandit+raid+village',
  'Nigeria+gunmen+church', 'Nigeria+gunmen+mosque', 'Nigeria+market+attack',
  'Nigeria+highway+robbery', 'Nigeria+prison+break', 'Nigeria+DSS+arrest',
  'Nigeria+army+operation+killed', 'Nigeria+navy+pirates', 'Nigeria+airforce+strike',
  'Nigeria+Taraba+militia', 'Nigeria+Benue+herdsmen', 'Nigeria+Nasarawa+clash',
  'Nigeria+Sokoto+bandit', 'Nigeria+Kebbi+attack', 'Nigeria+Niger+state+bandits',
  'Nigeria+Kogi+robbery', 'Nigeria+Kwara+kidnap', 'Nigeria+Edo+cult',
  'Nigeria+Delta+state+militants', 'Nigeria+Bayelsa+pipeline', 'Nigeria+Abia+IPOB',
  'Nigeria+Anambra+unknown+gunmen', 'Nigeria+Ebonyi+communal',
  'Nigeria+Lagos+robbery+one+chance', 'Nigeria+Abuja+kidnap',
  'Nigeria+Adamawa+Boko+Haram', 'Nigeria+Yobe+ISWAP',
  'Nigeria+Gombe+attack', 'Nigeria+Bauchi+bandits',
  'Nigeria+Jigawa+flood', 'Nigeria+Kano+explosion',
  'Nigeria+Ondo+Amotekun', 'Nigeria+Osun+ritual',
  'Nigeria+Ogun+kidnap', 'Nigeria+Ekiti+robbery',
  'Nigeria+Cross+River+cult', 'Nigeria+Akwa+Ibom+violence',
];

function generateDateRanges(monthsBack: number): { after: string; before: string }[] {
  const ranges: { after: string; before: string }[] = [];
  const now = new Date();
  // 3-day windows for more granular results
  const totalDays = monthsBack * 30;
  for (let d = 0; d < totalDays; d += 3) {
    const end = new Date(now.getTime() - d * 86_400_000);
    const start = new Date(end.getTime() - 3 * 86_400_000);
    ranges.push({ after: start.toISOString().split('T')[0], before: end.toISOString().split('T')[0] });
  }
  return ranges;
}

// ── Article Queue ────────────────────────────────────────────────────────────
const articleQueue: RawArticle[] = [];
let fetchingDone = false;
let totalFetched = 0;

// ── Fetch a single query URL ─────────────────────────────────────────────────
async function fetchQuery(url: string, queryKey: string): Promise<number> {
  if (progress.completedQueries.includes(queryKey)) return 0;

  let feed;
  try { feed = await rssParser.parseURL(url); } catch { 
    progress.completedQueries.push(queryKey);
    return 0; 
  }

  const items = (feed.items ?? []).slice(0, 20);
  let added = 0;

  for (const item of items) {
    const articleUrl = (item.link ?? item.guid ?? '').trim();
    if (!articleUrl || processedUrls.has(articleUrl)) continue;
    processedUrls.add(articleUrl);

    const content = (item.contentSnippet ?? item.content ?? item.summary ?? item.title ?? '').trim();
    const pubRaw = item.pubDate ?? item.isoDate ?? '';
    let publishedAt: string;
    try { publishedAt = pubRaw ? new Date(pubRaw).toISOString() : new Date().toISOString(); } catch { publishedAt = new Date().toISOString(); }

    articleQueue.push({
      title: (item.title ?? '').trim(),
      content: content || (item.title ?? ''),
      url: articleUrl,
      publishedAt,
      sourceName: item.creator ?? feed.title ?? 'Google News',
      sourceDomain: 'news.google.com',
    });
    added++;
  }

  progress.completedQueries.push(queryKey);
  return added;
}

// ── Concurrent fetcher pool ──────────────────────────────────────────────────
async function runFetchers() {
  const ranges = generateDateRanges(5);
  const allQueries: { url: string; key: string; label: string }[] = [];

  for (const range of ranges) {
    for (const kw of KEYWORDS) {
      const key = `${kw}|${range.after}|${range.before}`;
      if (progress.completedQueries.includes(key)) continue;
      const url = `https://news.google.com/rss/search?q=${kw}+after:${range.after}+before:${range.before}&hl=en-NG&gl=NG&ceid=NG:en`;
      allQueries.push({ url, key, label: `[${range.after}] ${kw.replace(/\+/g, ' ').slice(0, 25)}` });
    }
  }

  console.log(`  Queries to process: ${allQueries.length} (${progress.completedQueries.length} already done)`);

  // Process in batches of CONCURRENCY
  for (let i = 0; i < allQueries.length; i += CONCURRENCY) {
    const batch = allQueries.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map(q => fetchQuery(q.url, q.key))
    );

    const batchAdded = results.reduce((s, r) => s + (r.status === 'fulfilled' ? r.value : 0), 0);
    totalFetched += batchAdded;

    if (batchAdded > 0 || i % (CONCURRENCY * 5) === 0) {
      console.log(`  Batch ${Math.floor(i / CONCURRENCY) + 1}/${Math.ceil(allQueries.length / CONCURRENCY)}: +${batchAdded} articles queued (total: ${articleQueue.length} pending, ${totalFetched} fetched)`);
    }

    // Save progress every batch
    saveProgress(progress);
    saveUrlCache(processedUrls);

    // Small delay between batches to be polite to Google
    await new Promise(r => setTimeout(r, 500));
  }

  fetchingDone = true;
  console.log(`\n  Fetching complete: ${totalFetched} articles queued for AI extraction`);
}

// ── AI Extraction Workers ────────────────────────────────────────────────────
let extractedCount = 0;
let insertedCount = 0;

async function extractionWorker(workerId: number) {
  while (true) {
    const article = articleQueue.shift();
    if (!article) {
      if (fetchingDone) break;
      await new Promise(r => setTimeout(r, 1000));
      continue;
    }

    try {
      const { incident } = await extractIncidentFromArticle(article);
      if (incident) {
        extractedCount++;
        progress.totalExtracted++;
        const result = await processIncident(incident);
        if (result.action === 'inserted') {
          insertedCount++;
          progress.totalInserted++;
          if (insertedCount % 10 === 0) {
            console.log(`  [Worker ${workerId}] ${insertedCount} inserted, ${extractedCount} extracted, ${articleQueue.length} remaining`);
          }
        }
      }
    } catch {}

    await new Promise(r => setTimeout(r, AI_DELAY_MS));
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  THE WATCHMAN — High-Concurrency 5-Month Backfill');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`  RSS Concurrency: ${CONCURRENCY} parallel fetchers`);
  console.log(`  AI Workers: ${AI_CONCURRENCY} (${Math.round(1000/AI_DELAY_MS * AI_CONCURRENCY * 60)} extractions/min)`);
  console.log(`  Target: 5 months × 30 keywords = 660 queries`);
  console.log(`  Cache: ${processedUrls.size} URLs cached (won't re-process)`);
  console.log(`  Progress: ${progress.completedQueries.length} queries done, ${progress.totalInserted} inserted`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  // Start fetchers and extraction workers in parallel
  const fetchPromise = runFetchers();

  // Give fetchers a 3-second head start to fill the queue
  await new Promise(r => setTimeout(r, 3000));

  // Start AI extraction workers
  const workers = Array.from({ length: AI_CONCURRENCY }, (_, i) => extractionWorker(i + 1));

  // Wait for everything
  await fetchPromise;
  await Promise.all(workers);

  // Final save
  saveProgress(progress);
  saveUrlCache(processedUrls);

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log(`  BACKFILL COMPLETE`);
  console.log(`  Articles fetched: ${totalFetched}`);
  console.log(`  Incidents extracted: ${progress.totalExtracted}`);
  console.log(`  New inserts: ${progress.totalInserted}`);
  console.log(`  URL cache size: ${processedUrls.size} (persisted to disk)`);
  console.log('═══════════════════════════════════════════════════════════════');

  process.exit(0);
}

main().catch(err => { console.error('Backfill error:', err); process.exit(1); });
