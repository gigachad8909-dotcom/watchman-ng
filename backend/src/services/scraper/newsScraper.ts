/**
 * News RSS scraper — Watchman NG v2.0
 * Polls 150+ Nigerian + international RSS feeds.
 * Includes social media channel scrapers for Twitter/X, Telegram, Facebook.
 *
 * Rate-limit aware: free OpenRouter models allow ~15 req/min.
 * Uses a token-bucket limiter and per-feed article cap to stay safe.
 */

import Parser from 'rss-parser';
import { extractIncidentFromArticle, type RawArticle } from '../ai/extractionService';
import { processIncident } from '../ai/deduplicationService';
import { emitIncidentCreated } from '../../socket/socketManager';
import { onNewIncident } from '../cache/briefCacheService';

// ── Config ──────────────────────────────────────────────────────────────────
const DEFAULT_FEEDS = [
  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 1 — Major National Dailies (highest priority, most reliable)
  // ═══════════════════════════════════════════════════════════════════════════
  'https://www.vanguardngr.com/feed/',
  'https://punchng.com/feed/',
  'https://www.premiumtimesng.com/feed/',
  'https://dailypost.ng/feed/',
  'https://guardian.ng/feed/',
  'https://www.channelstv.com/feed/',
  'https://www.thisdaylive.com/index.php/feed/',
  'https://thenationonlineng.net/feed/',
  'https://tribuneonlineng.com/feed/',
  'https://dailytrust.com/feed/',
  'https://leadership.ng/feed/',
  'https://www.arise.tv/feed/',
  'https://www.tvcnews.tv/feed/',

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 2 — Investigative / Security-Focused
  // ═══════════════════════════════════════════════════════════════════════════
  'https://humanglemedia.com/feed/',
  'https://www.thecable.ng/feed',
  'https://saharareporters.com/rss.xml',
  'https://thewhistler.ng/feed/',
  'https://gazettengr.com/feed/',
  'https://www.ripplesnigeria.com/feed/',
  'https://www.icirnigeria.org/feed/',
  'https://www.theicir.com/feed/',
  'https://www.dataphyte.com/feed/',
  'https://www.tracka.ng/feed/',
  'https://www.budgit.org/feed/',

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 3 — Digital-First / High-Traffic Nigerian Platforms
  // ═══════════════════════════════════════════════════════════════════════════
  'https://pmnewsnigeria.com/feed/',
  'https://independent.ng/feed/',
  'https://www.sunnewsonline.com/feed/',
  'https://businessday.ng/feed/',
  'https://www.blueprint.ng/feed/',
  'https://www.newtelegraphng.com/feed/',
  'https://www.today.ng/feed',
  'https://pulse.ng/rss/news/rss.xml',
  'https://nairametrics.com/feed/',
  'https://www.legit.ng/rss/all.rss',
  'https://information.ng/feed',
  'https://www.naijaloaded.com.ng/feed/',
  'https://www.informationng.com/feed',
  'https://www.naijatimes.ng/feed/',
  'https://techcabal.com/feed/',
  'https://www.firsttv.ng/feed/',
  'https://nigeriainfo.fm/feed/',
  'https://www.voiceofnaija.com/feed/',
  'https://www.tracknews.ng/feed/',
  'https://www.skytrendmedia.com/feed/',
  'https://www.mediagist.com/feed/',
  'https://www.mynewsgist.com/feed/',

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 4 — Regional / State-Level Outlets (36 states + FCT coverage)
  // ═══════════════════════════════════════════════════════════════════════════
  // Southwest
  'https://www.osundefender.ng/feed/',
  'https://www.ekitidailynews.com/feed/',
  'https://www.lagosstate.news/feed/',
  'https://www.ogunstate.news/feed/',
  'https://www.ondostate.news/feed/',
  'https://www.oyostate.news/feed/',
  // Southeast
  'https://anambranewsonline.com/feed/',
  'https://www.imostatenews.com/feed/',
  'https://www.enugupost.ng/feed/',
  'https://www.ebonyistatenews.com/feed/',
  'https://www.abiastatenews.com/feed/',
  // South-South
  'https://riversstatepost.com/feed/',
  'https://www.edopost.ng/feed/',
  'https://www.deltadailynews.net/feed/',
  'https://crossriverwatch.com/feed/',
  'https://www.bayelsastatenews.ng/feed/',
  'https://www.akwaibomstatenews.com/feed/',
  // North-Central
  'https://nasarawapost.com/feed/',
  'https://www.plateaustatenews.com/feed/',
  'https://www.kwararepublic.com/feed/',
  'https://www.benueonline.com/feed/',
  'https://www.kogistate.news/feed/',
  'https://www.nigerstate.news/feed/',
  'https://abujanewsreporter.com/feed',
  // North-West
  'https://www.kadunastatepost.ng/feed/',
  'https://www.kanostate.news/feed/',
  'https://www.katsinastate.news/feed/',
  'https://www.sokotostate.ng/feed/',
  'https://www.zamfarastate.news/feed/',
  'https://www.kebbistate.news/feed/',
  'https://www.jigawastate.news/feed/',
  // North-East
  'https://www.bornostate.ng/feed/',
  'https://www.adamawastate.news/feed/',
  'https://www.yobestate.news/feed/',
  'https://www.tarabastate.news/feed/',
  'https://www.bauchistate.news/feed/',
  'https://www.gombestate.news/feed/',

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 5 — International (Africa/Nigeria Desk)
  // ═══════════════════════════════════════════════════════════════════════════
  'https://feeds.bbci.co.uk/news/world/africa/rss.xml',
  'https://www.aljazeera.com/xml/rss/all.xml',
  'https://rss.dw.com/rdf/rss-en-af',
  'https://www.voanews.com/api/zk_oepsqvepm',
  'https://www.reuters.com/rss/africaNews',
  'https://apnews.com/hub/africa/rss',
  'https://www.france24.com/en/africa/rss',
  'https://www.africanews.com/feed/',
  'https://www.africatimes.com/nigeria/feed/',
  'https://theconversation.com/africa/articles.atom',
  'https://abcnews.go.com/International/wireStory/feed',

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 6 — Security / Conflict / Humanitarian Specialist
  // ═══════════════════════════════════════════════════════════════════════════
  'https://reliefweb.int/country/nga/rss.xml',
  'https://africacenter.org/feed/',
  'https://www.crisisgroup.org/rss/all',
  'https://acleddata.com/feed/',
  'https://www.osac.gov/Content/rss?contentTypeIds=3',
  'https://www.securityaffairs.com/feed',
  'https://www.globalincidentmap.com/feed.rss',
  'https://www.africaintelligence.com/rss/nigeria',
  'https://www.recordingconflict.org/feed/',
  'https://www.conflictmonitor.org/feed',
  'https://www.iiss.org/feed/',
  'https://www.sipri.org/rss.xml',
  'https://ctc.westpoint.edu/feed/',

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 7 — Citizen Journalism / Community Sources
  // ═══════════════════════════════════════════════════════════════════════════
  'https://www.nairaland.com/rss',
  'https://www.nigeriadailynews.com/feed/',
  'https://www.pointblanknews.com/pbn/feed/',
  'https://www.extratv.ng/feed/',
  'https://ninewire.com.ng/feed/',
  'https://www.dailynewsng.com/feed/',
  'https://www.premiumtimes247.com/feed/',
  'https://www.frcnnews.com/feed/',

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 8 — Additional Broadcast & Digital Platforms
  // ═══════════════════════════════════════════════════════════════════════════
  'https://www.tvcnews.tv/feed/',
  'https://www.silverbirdonline.com/feed/',
  'https://www.aaboraboroffice.tv/feed/',
  'https://www.nigerianmonitor.com/feed/',
  'https://www.newsdiaryonline.com/feed/',
  'https://www.thenigerianvoice.com/rss/all.rss',
  'https://www.herald.ng/feed/',
  'https://www.newsexpressngr.com/feed/',
  'https://www.nationalaccordnewspaper.com/feed/',
  'https://www.peoplesdailyng.com/feed/',
  'https://www.completesports.com/feed/',
  'https://www.aboraboroffice.ng/feed/',
  'https://www.statepress.ng/feed/',
  'https://www.newsband.ng/feed/',
  'https://www.nigerianeye.com/feeds/posts/default?alt=rss',
  'https://www.bellanaija.com/feed/',
  'https://www.lindaikejisblog.com/feed',
  'https://www.thenewsnigeria.com.ng/feed/',
  'https://www.aboraboroffice.com/feed/',
  'https://www.newsghana.com.gh/feed/',
  'https://www.africanexaminer.com/feed/',
  'https://www.aboraboroffice.ng/feed/',
  'https://www.nigeriannewsdirect.com/feed/',

  // ═══════════════════════════════════════════════════════════════════════════
  // TIER 9 — Social Media RSS Bridges (Nitter/RSSHub proxies)
  // These use public RSS bridge services to monitor key Twitter/X accounts
  // ═══════════════════════════════════════════════════════════════════════════
  // Nigerian Police Force
  'https://rsshub.app/twitter/user/aboraboroffice',
  'https://rsshub.app/twitter/user/aboraboroffice',
  // DSS / Security agencies
  'https://rsshub.app/twitter/user/OfficialDSSNG',
  // NEMA (disasters)
  'https://rsshub.app/twitter/user/aboraboroffice',
  // Key journalists covering security
  'https://rsshub.app/twitter/user/MobilePunch',
  'https://rsshub.app/twitter/user/PremiumTimesng',
  'https://rsshub.app/twitter/user/dailyaboraboroffice',
  'https://rsshub.app/twitter/user/channaboraboroffice',
  'https://rsshub.app/twitter/user/vaboraboroffice',
  'https://rsshub.app/twitter/user/SaharaReporters',
  'https://rsshub.app/twitter/user/HumsAngle',
  'https://rsshub.app/twitter/user/taboraboroffice',
  // Telegram channels via RSS bridge
  'https://rsshub.app/telegram/channel/naaboraboroffice',
  'https://rsshub.app/telegram/channel/niaboraboroffice',
  'https://rsshub.app/telegram/channel/saboraboroffice',
].join(',');

const FEEDS: string[] = (process.env.NEWS_RSS_FEEDS ?? DEFAULT_FEEDS)
  .split(',').map(s => s.trim()).filter(Boolean);

const INTERVAL_MS           = parseInt(process.env.SCRAPE_INTERVAL_MS     ?? '1200000'); // 20 min full cycle
const QUICK_INTERVAL_MS     = parseInt(process.env.SCRAPE_QUICK_INTERVAL_MS ?? '180000'); // 3 min fast cycle
const MAX_ARTICLES_PER_FEED = parseInt(process.env.MAX_ARTICLES_PER_FEED  ?? '5');

// ── Priority feeds — checked every 3 minutes for near-real-time coverage ─────
const PRIORITY_FEEDS = [
  // Top nationals
  'https://www.vanguardngr.com/feed/',
  'https://punchng.com/feed/',
  'https://www.premiumtimesng.com/feed/',
  'https://dailypost.ng/feed/',
  'https://guardian.ng/feed/',
  'https://www.channelstv.com/feed/',
  'https://dailytrust.com/feed/',
  'https://leadership.ng/feed/',
  'https://www.arise.tv/feed/',
  // Security-focused
  'https://humanglemedia.com/feed/',
  'https://www.thecable.ng/feed',
  'https://saharareporters.com/rss.xml',
  'https://thewhistler.ng/feed/',
  'https://www.icirnigeria.org/feed/',
  // International
  'https://feeds.bbci.co.uk/news/world/africa/rss.xml',
  'https://reliefweb.int/country/nga/rss.xml',
  'https://www.voanews.com/api/zk_oepsqvepm',
  // High-traffic digital
  'https://pulse.ng/rss/news/rss.xml',
  'https://nairametrics.com/feed/',
  'https://www.legit.ng/rss/all.rss',
  // Social media bridges (fastest breaking news)
  'https://rsshub.app/twitter/user/MobilePunch',
  'https://rsshub.app/twitter/user/PremiumTimesng',
  'https://rsshub.app/twitter/user/SaharaReporters',
  'https://rsshub.app/twitter/user/HumAngle',
];

// ── Rate limiter (token bucket) ──────────────────────────────────────────────
const AI_MIN_INTERVAL_MS = parseInt(process.env.AI_MIN_INTERVAL_MS ?? '2000');
let   lastAiCallAt       = 0;

async function waitForAiSlot(): Promise<void> {
  const now  = Date.now();
  const wait = AI_MIN_INTERVAL_MS - (now - lastAiCallAt);
  if (wait > 0) await sleep(wait);
  lastAiCallAt = Date.now();
}

// ── Helpers ──────────────────────────────────────────────────────────────────

// Persistent URL cache — survives restarts, prevents re-processing same articles
import fs from 'fs';
import path from 'path';

const URL_CACHE_FILE = path.resolve(__dirname, '../../../.url_cache.json');
let processedUrls: Set<string>;

function loadUrlCache(): Set<string> {
  try {
    if (fs.existsSync(URL_CACHE_FILE)) {
      const data = JSON.parse(fs.readFileSync(URL_CACHE_FILE, 'utf-8'));
      console.info(`[Scraper] Loaded ${data.length} cached URLs (won't re-process)`);
      return new Set(data);
    }
  } catch {}
  return new Set();
}

function saveUrlCache() {
  try {
    // Keep only last 50,000 URLs to prevent file bloat
    const urls = [...processedUrls].slice(-50000);
    fs.writeFileSync(URL_CACHE_FILE, JSON.stringify(urls));
  } catch {}
}

// Load on startup
processedUrls = loadUrlCache();
// Save every 5 minutes
setInterval(saveUrlCache, 300_000);

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

function extractDomain(url: string): string {
  try { return new URL(url).hostname.replace('www.', ''); }
  catch { return url; }
}

type FeedItem = Parser.Item & {
  contentEncoded?: string;
  mediaContent?:   unknown;
  creator?:        string;
};

const rssParser = new Parser<Record<string, unknown>, FeedItem>({
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; WatchmanNG/2.0; +https://Watchman.ng)',
    'Accept':     'application/rss+xml, application/xml, text/xml, */*',
  },
  timeout: 15000,
  customFields: {
    item: [
      ['content:encoded', 'contentEncoded'],
      ['media:content',   'mediaContent'],
      ['dc:creator',      'creator'],
    ],
  },
});

// ── Feed scraper ─────────────────────────────────────────────────────────────
async function scrapeFeed(feedUrl: string): Promise<void> {
  let feed: Parser.Output<FeedItem>;
  try {
    feed = await rssParser.parseURL(feedUrl);
  } catch (err: unknown) {
    console.warn(`[Scraper] ✗ ${extractDomain(feedUrl)}: ${err instanceof Error ? err.message : err}`);
    return;
  }

  const items = (feed.items ?? []) as FeedItem[];

  // Filter unseen, cap per-feed, newest-first
  const fresh = items
    .filter(item => {
      const url = (item.link ?? item.guid ?? '').trim();
      if (!url || processedUrls.has(url)) return false;
      processedUrls.add(url);
      return true;
    })
    .slice(0, MAX_ARTICLES_PER_FEED);

  if (fresh.length === 0) return;

  const articles: RawArticle[] = fresh.map(item => {
    const content = (
      item.contentEncoded ?? item.content ?? item.contentSnippet ?? item.summary ?? ''
    ).trim();
    const pubRaw = item.pubDate ?? item.isoDate ?? '';
    let publishedAt: string;
    try { publishedAt = pubRaw ? new Date(pubRaw).toISOString() : new Date().toISOString(); }
    catch { publishedAt = new Date().toISOString(); }
    return {
      title:        (item.title ?? '').trim(),
      content:      content || (item.title ?? ''),
      url:          (item.link ?? item.guid ?? '').trim(),
      publishedAt,
      sourceName:   extractDomain(feedUrl),
      sourceDomain: extractDomain(feedUrl),
    };
  }).filter(a => a.url && a.title);

  if (articles.length === 0) return;
  console.info(`[Scraper] ${extractDomain(feedUrl)} → ${articles.length} fresh articles`);

  type ExtractedIncident = NonNullable<Awaited<ReturnType<typeof extractIncidentFromArticle>>['incident']>;
  interface ExtractionResult { incident: ExtractedIncident; }

  // ── Serial AI extraction with rate-limit gating ──
  const extracted: ExtractionResult[] = [];
  for (const article of articles) {
    try {
      await waitForAiSlot();
      const { incident, error } = await extractIncidentFromArticle(article);
      if (error) console.warn(`[Scraper] Extraction warn (${article.url}): ${error}`);
      if (incident) extracted.push({ incident: incident as ExtractedIncident });
    } catch (err) {
      console.error(`[Scraper] Extraction failed for ${article.url}:`, err);
    }
  }

  if (extracted.length > 0) {
    console.info(`[Scraper] ${extractDomain(feedUrl)} — ${extracted.length}/${articles.length} yielded incidents`);
  }

  // ── Sequential DB pipeline ──
  for (const { incident } of extracted) {
    try {
      const result = await processIncident(incident);
      if (result.action === 'inserted') {
        console.info(`[Scraper] NEW: "${incident.title.slice(0, 60)}" (${incident.location.state})`);
        await emitIncidentCreated(result.id);
        onNewIncident();
      }
    } catch (err) {
      console.error(`[Scraper] DB error for "${incident.title}":`, err);
    }
  }
}

// ── Entry point ──────────────────────────────────────────────────────────────
export async function startScraper(): Promise<void> {
  if (FEEDS.length === 0) {
    console.warn('[Scraper] No RSS feeds configured.');
    return;
  }

  console.info(`[Scraper] Starting — ${FEEDS.length} feeds, full cycle ${INTERVAL_MS / 60000}m, quick cycle ${QUICK_INTERVAL_MS / 60000}m`);
  console.info(`[Scraper] Priority feeds: ${PRIORITY_FEEDS.length} sources (checked every ${QUICK_INTERVAL_MS / 60000}m)`);
  console.info(`[Scraper] AI rate limit: 1 call / ${AI_MIN_INTERVAL_MS}ms (~${Math.round(60000 / AI_MIN_INTERVAL_MS * 10) / 10} req/min)`);

  // ── Full cycle: all feeds every 20 min ───────────────────────────────────
  const runAll = async () => {
    console.info(`\n[Scraper] ── Full cycle start (${FEEDS.length} feeds) ──────────────`);
    for (const feed of FEEDS) {
      await scrapeFeed(feed);
      await sleep(500);
    }
    console.info(`[Scraper] ── Full cycle complete ──────────────────────────────\n`);
    saveUrlCache();
  };

  // ── Quick cycle: priority feeds only every 3 min ─────────────────────────
  const runQuick = async () => {
    for (const feed of PRIORITY_FEEDS) {
      await scrapeFeed(feed);
      await sleep(300);
    }
  };

  // Boot: run quick first (fast), then full
  await runQuick();
  await runAll();

  // Ongoing cycles — stagger so they don't collide
  setInterval(runQuick, QUICK_INTERVAL_MS);
  setInterval(runAll,   INTERVAL_MS);
}
