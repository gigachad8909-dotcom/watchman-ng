/**
 * AI Incident Extraction Service
 *
 * Sends news articles to OpenAI and extracts structured incident data.
 * Includes a deeply-tuned system prompt for Nigerian geography, pidgin, and incident taxonomy.
 */

import OpenAI from 'openai';
import { geocodeAddress } from '../geocoding/geocodingService';
import {
  NIGERIA_STATES, INCIDENT_TAXONOMY, SOURCE_TIERS, DEFAULT_SOURCE_TIER,
} from '../../utils/nigeriaGeography';
import type { Incident, Location } from '../../models/incident';
import { v4 as uuidv4 } from 'uuid';

// Supports OpenAI directly OR OpenRouter (set OPENAI_BASE_URL=https://openrouter.ai/api/v1)
const openai = new OpenAI({
  apiKey:  process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
  defaultHeaders: process.env.OPENAI_BASE_URL ? {
    'HTTP-Referer': 'https://Watchman.ng',
    'X-Title':      'Watchman Nigeria',
  } : undefined,
});
const MODEL = process.env.OPENAI_MODEL ?? 'qwen/qwen3-9b';

const EXTRACTION_SYSTEM_PROMPT = `
You are a security intelligence analyst specializing in Nigeria. Extract structured incident data from news articles.

NIGERIA CONTEXT:
- All 36 states + FCT: ${NIGERIA_STATES.join(', ')}
- Nigerian English/Pidgin: "oga"=boss, "area boys"=street gang, "okada"=motorcycle taxi, "danfo"=minibus, "one-chance"=robbery bus, "keke"=tricycle, "bandits"=armed groups in NW Nigeria
- Groups: ISWAP/JAS/Boko Haram (NE), ESN/IPOB (SE), Lakurawa (NW), MEND/militias (Niger Delta)
- Geography: Lagos (SW hub), Abuja/FCT (capital), Borno/Yobe/Adamawa (NE conflict), Zamfara/Katsina/Kaduna (NW banditry), Plateau (ethno-religious), Rivers/Delta (Niger Delta)

INCIDENT TAXONOMY (use EXACTLY one of these values):
${INCIDENT_TAXONOMY.join(', ')}

CATEGORY GUIDANCE:
- kidnapping: abduction for ransom, rescue operations
- robbery: armed robbery, carjacking, one-chance, home invasion
- terrorism: ISWAP/BH/ESN/militant attacks, suicide bombs, IED
- assassination: targeted killing of a named individual
- shooting: gun violence (not terrorism/robbery)
- bombing: explosion/IED without confirmed terror group
- communal_violence: ethnic/religious clashes, farmer-herder conflict
- cult_violence: campus cult, area boys, street gang violence
- cattle_rustling: livestock theft, herder/farmer land disputes
- piracy: sea/waterway attack, boat hijacking
- missing_person: disappearance without confirmed abduction
- gbv: gender-based violence, sexual assault, domestic abuse
- protest: demonstration, strike, civil unrest
- flood/fire/accident: natural/industrial disasters
- scam: financial fraud, cybercrime
- other: any civic incident not matching above

SEVERITY:
- critical: 5+ dead, mass kidnapping (10+), active terrorism/coordinated attack
- high: 1-4 dead, armed robbery, serious assault, hostage situation
- medium: injuries only, attempted crime, minor clash
- low: fraud/scam, minor vandalism, missing person (no violence confirmed)

EXTRACTION RULES:
1. Only extract if the incident occurred IN Nigeria
2. Extract the most specific location (landmark > street > LGA > city > state)
3. Dates: ISO 8601 format. "Yesterday"/"Monday" = calculate from article publish date
4. isRelevant=false for non-security content (politics, economy, sports, entertainment)
5. actors: who committed the act (bandits/police/cult/etc), response: government/security action
6. FIX TYPOS in your output (grammar, spelling) but NEVER alter names of people, places, organizations, or ethnic groups — preserve them exactly as written
7. Use proper capitalization for Nigerian place names (e.g., "Maiduguri" not "maiduguri")
8. If the article mentions casualties, always include exact numbers. If "several" or "many", estimate conservatively

RETURN FORMAT (JSON only — no markdown fences):
{
  "title": "Concise factual headline (max 120 chars)",
  "summary": "2-3 sentences: what happened, who was affected, current status",
  "category": "<taxonomy value>",
  "severity": "<critical|high|medium|low>",
  "location": {
    "rawText": "exact location text from article",
    "state": "<canonical state name>",
    "lga": "<LGA or city if mentioned>",
    "address": "<most specific address or landmark>"
  },
  "occurredAt": "<ISO datetime>",
  "fatalities": <integer>,
  "injuries": <integer>,
  "actors": "<perpetrator description or empty string>",
  "response": "<security/government response or empty string>",
  "tags": ["<max 5 relevant tags>"],
  "isRelevant": true
}

If not a relevant security/civic incident: { "isRelevant": false }
`.trim();

export interface RawArticle {
  title:       string;
  content:     string;
  url:         string;
  publishedAt: string;
  sourceName:  string;
  sourceDomain: string;
}

export interface ExtractionResult {
  incident: Omit<Incident, 'id' | 'reportedAt' | 'rawEmbedding'> | null;
  error?:   string;
}

export async function extractIncidentFromArticle(
  article: RawArticle
): Promise<ExtractionResult> {
  const sourceTier = getSourceTier(article.sourceDomain);

  const userContent = `
SOURCE: ${article.sourceName} (${article.sourceDomain})
PUBLISHED: ${article.publishedAt}
TITLE: ${article.title}

CONTENT:
${article.content.slice(0, 3000)}
  `.trim();

  let parsed: Record<string, unknown>;
  // Retry up to 3 times with exponential backoff for rate-limit errors
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await openai.chat.completions.create({
        model: MODEL,
        messages: [
          { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
          { role: 'user',   content: userContent },
        ],
        temperature: 0.1,
        max_tokens:  700,
      });
      const raw = response.choices[0]?.message?.content ?? '{}';
      parsed = JSON.parse(extractJson(raw));
      lastErr = null;
      break;
    } catch (err: unknown) {
      lastErr = err;
      const msg = String(err);
      // Only back-off on 429 rate-limit errors
      if (msg.includes('429') || msg.includes('rate limit') || msg.includes('Rate limit')) {
        const waitMs = [2000, 8000, 20000][attempt] ?? 20000;
        await new Promise(r => setTimeout(r, waitMs));
      } else {
        return { incident: null, error: `AI extraction failed: ${err}` };
      }
    }
  }
  if (lastErr) return { incident: null, error: `AI extraction failed after retries: ${lastErr}` };
  parsed = parsed!;

  if (!parsed.isRelevant) return { incident: null };

  // Geocode the location
  const locRaw = (parsed.location as Record<string, string>) ?? {};
  const geocoded = await geocodeAddress(
    [locRaw.address, locRaw.lga, locRaw.state, 'Nigeria'].filter(Boolean).join(', ')
  );

  const location: Location = geocoded
    ? {
        lat:      geocoded.lat,
        lng:      geocoded.lng,
        state:    geocoded.state || (locRaw.state as string) || 'Unknown',
        lga:      geocoded.lga  || (locRaw.lga as string)   || '',
        address:  locRaw.address as string || geocoded.display,
        accuracy: geocoded.accuracy,
      }
    : {
        lat:      9.082,
        lng:      8.675,
        state:    (locRaw.state as string) || 'Unknown',
        lga:      (locRaw.lga as string)   || '',
        address:  (locRaw.address as string) || (locRaw.rawText as string) || 'Nigeria',
        accuracy: 'city-level',
      };

  // Compute confidence score
  const baseConfidence    = sourceTier;
  const locationBonus     = geocoded?.accuracy === 'exact' ? 0.05 : 0;
  const corroborationBonus = 0; // Caller updates this after dedup
  const confidenceScore   = Math.min(1, baseConfidence + locationBonus + corroborationBonus);

  // Always use the article's publishedAt — this is the only reliable timestamp
  // The AI cannot know when an event actually occurred, only the news outlet knows
  const occurredAt = article.publishedAt;

  const incident: Omit<Incident, 'id' | 'reportedAt' | 'rawEmbedding'> = {
    title:              (parsed.title as string) || article.title,
    summary:            (parsed.summary as string) || '',
    category:           (parsed.category as Incident['category']) || 'other',
    severity:           (parsed.severity as Incident['severity']) || 'low',
    location,
    occurredAt,
    source:             'news',
    sourceUrl:          article.url,
    sourceName:         article.sourceName,
    fatalities:         (parsed.fatalities as number) || 0,
    injuries:           (parsed.injuries as number)   || 0,
    confidenceScore,
    corroborationCount: 1,
    isVerified:         false,
    tags:               (parsed.tags as string[]) || [],
  };

  return { incident };
}

function getSourceTier(domain: string): number {
  for (const [key, tier] of Object.entries(SOURCE_TIERS)) {
    if (domain.includes(key)) return tier;
  }
  return DEFAULT_SOURCE_TIER;
}

/** Extract first JSON block from text (handles markdown code fences) */
function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf('{');
  const end   = text.lastIndexOf('}');
  if (start !== -1 && end !== -1) return text.slice(start, end + 1);
  return text;
}

/**
 * Generate a real embedding via OpenAI text-embedding-3-small (1536 dims).
 * Falls back to a deterministic 1536-dim hash vector if the API call fails.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const embeddingModel = process.env.OPENAI_EMBEDDING_MODEL ?? 'none';

  // Use real OpenAI embeddings when a model is configured
  if (embeddingModel !== 'none') {
    try {
      const response = await openai.embeddings.create({
        model: embeddingModel,
        input: text.slice(0, 8000),
      });
      return response.data[0].embedding;
    } catch {
      // Fall through to hash-based fallback
    }
  }

  // Hash-based fallback: deterministic 1536-dim float vector (matches DB schema)
  return hashEmbedding(text, 1536);
}

/** Deterministic 384-dim pseudo-embedding from text hash */
function hashEmbedding(text: string, dims: number): number[] {
  const normalized = text.toLowerCase().replace(/\s+/g, ' ').trim();
  const vec = new Array(dims).fill(0);
  let h1 = 0x9e3779b9, h2 = 0x6c62272e;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x119de1f3);
    h2 = Math.imul(h2 ^ c, 0x45d9f3b);
    const dim = (i * 7 + c * 13) % dims;
    vec[dim] += Math.sin(h1 * 0.000001) * 0.5;
    vec[(dim + dims / 2 | 0) % dims] += Math.cos(h2 * 0.000001) * 0.3;
  }
  // L2-normalize
  const mag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map(v => v / mag);
}
