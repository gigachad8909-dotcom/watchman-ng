/**
 * Daily Intelligence Brief generation service.
 * Uses OpenAI to synthesize incidents into an executive summary.
 */

import OpenAI from 'openai';
import { query } from '../../db/pool';
import type { DailyBrief, ThreatLevel, NotableIncident } from './types';
import { v4 as uuidv4 } from 'uuid';

const openai = new OpenAI({
  apiKey:  process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
  defaultHeaders: process.env.OPENAI_BASE_URL ? {
    'HTTP-Referer': 'https://Watchman.ng',
    'X-Title':      'Watchman Nigeria',
  } : undefined,
});
const MODEL = (process.env.BRIEF_MODEL || process.env.OPENAI_MODEL) ?? 'qwen/qwen3-9b';

interface RawIncidentRow {
  category:    string;
  severity:    string;
  state:       string;
  lga:         string;
  title:       string;
  summary:     string;
  fatalities:  number;
  injuries:    number;
  occurred_at: Date;
}

export async function generateDailyBrief(date: Date = new Date()): Promise<DailyBrief> {
  // Use last 48 hours so the brief is never empty at the start of a new day
  const windowStart = new Date(date.getTime() - 48 * 3600 * 1000);

  const incidents = await query<RawIncidentRow>(`
    SELECT category, severity, state, lga, title, summary, fatalities, injuries, occurred_at
    FROM incidents
    WHERE occurred_at >= $1
    ORDER BY severity DESC, fatalities DESC, occurred_at DESC
    LIMIT 150
  `, [windowStart.toISOString()]);

  // Compute breakdown
  const breakdown: Record<string, number> = {};
  const stateCount: Record<string, number> = {};
  let totalFatalities = 0;
  let totalInjuries   = 0;
  let criticalCount   = 0;

  for (const inc of incidents) {
    breakdown[inc.category]  = (breakdown[inc.category] ?? 0) + 1;
    stateCount[inc.state]    = (stateCount[inc.state] ?? 0) + 1;
    totalFatalities += inc.fatalities ?? 0;
    totalInjuries   += inc.injuries ?? 0;
    if (inc.severity === 'critical') criticalCount++;
  }

  const hotspots = Object.entries(stateCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([s]) => s);

  const threatLevel = computeThreatLevel(incidents, criticalCount, totalFatalities);

  if (incidents.length === 0) {
    return buildEmptyBrief(date, threatLevel, breakdown);
  }

  // Build rich incident context — include full summary text
  const incidentContext = incidents
    .slice(0, 40)
    .map((i, idx) => {
      const loc = i.lga ? `${i.lga}, ${i.state}` : i.state;
      const cas  = [
        i.fatalities > 0 ? `${i.fatalities} killed` : '',
        i.injuries   > 0 ? `${i.injuries} injured`  : '',
      ].filter(Boolean).join(', ');
      return `${idx + 1}. [${i.severity.toUpperCase()}] [${i.category}] ${i.title} — ${loc}${cas ? ` (${cas})` : ''}\n   ${i.summary}`;
    })
    .join('\n\n');

  const prompt = `
You are a senior security intelligence analyst producing a detailed executive brief for Nigeria.

REPORTING PERIOD: Last 48 hours (as of ${date.toDateString()})
TOTAL INCIDENTS: ${incidents.length}
FATALITIES: ${totalFatalities}  INJURIES: ${totalInjuries}
HOTSPOT STATES: ${hotspots.join(', ')}

INCIDENTS (most severe first):
${incidentContext}

Produce a structured intelligence brief. Return ONLY valid JSON with these exact fields:
{
  "headline": "<1 sharp sentence capturing the dominant threat today>",
  "summary": "<3-4 sentences: detailed situational overview naming specific locations, perpetrators, and impact>",
  "keyDevelopments": [
    "<specific development 1 — name the incident, location, outcome>",
    "<specific development 2>",
    "<specific development 3>",
    "<specific development 4>",
    "<specific development 5>"
  ],
  "notableIncidents": [
    {
      "title": "<incident title>",
      "state": "<Nigerian state>",
      "category": "<category>",
      "severity": "<critical|high|medium|low>",
      "detail": "<2 sentences: who, what, where, outcome — be specific with names and numbers>",
      "fatalities": <number>,
      "injuries": <number>
    }
  ],
  "advisories": [
    "<specific, actionable safety advisory 1 — name the affected area>",
    "<advisory 2>",
    "<advisory 3>"
  ],
  "regionalRisk": {
    "North East": "<low|moderate|high|critical>",
    "North West": "<low|moderate|high|critical>",
    "North Central": "<low|moderate|high|critical>",
    "South West": "<low|moderate|high|critical>",
    "South East": "<low|moderate|high|critical>",
    "South South": "<low|moderate|high|critical>"
  }
}

Include ALL significant incidents in notableIncidents (up to 10). Be specific — use real names, places, and figures from the incident data above.
`.trim();

  let aiContent: {
    headline:         string;
    summary:          string;
    keyDevelopments:  string[];
    notableIncidents: NotableIncident[];
    advisories?:      string[];
    regionalRisk?:    Record<string, string>;
  };

  try {
    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: 'You are a professional security analyst. Be factual, specific, and neutral. Always respond with valid JSON only — no markdown, no explanation.' },
        { role: 'user',   content: prompt },
      ],
      temperature: 0.3,
      max_tokens:  4000,
    });
    const raw = response.choices[0]?.message?.content ?? '{}';
    aiContent = JSON.parse(extractJson(raw));
  } catch {
    // Fallback: build notableIncidents directly from DB rows
    const notable: NotableIncident[] = incidents.slice(0, 8).map(i => ({
      title:      i.title,
      state:      i.state,
      category:   i.category,
      severity:   i.severity,
      detail:     i.summary,
      fatalities: i.fatalities ?? 0,
      injuries:   i.injuries ?? 0,
    }));

    aiContent = {
      headline:         `${incidents.length} security incidents recorded across Nigeria in the last 48 hours.`,
      summary:          `Intelligence monitoring recorded ${incidents.length} incidents across multiple states. ${totalFatalities} fatalities and ${totalInjuries} injuries reported. Key affected areas include ${hotspots.slice(0, 3).join(', ')}.`,
      keyDevelopments:  [
        `${criticalCount} critical incidents logged`,
        `${totalFatalities} fatalities reported across all incidents`,
        `${hotspots[0] ?? 'Multiple states'} recorded highest incident concentration`,
        `${breakdown['kidnapping'] ?? 0} kidnapping cases, ${breakdown['terrorism'] ?? 0} terrorism-related incidents`,
      ].filter(s => !s.startsWith('0')),
      notableIncidents: notable,
      advisories:       ['Exercise heightened vigilance in hotspot states', 'Avoid travel to conflict-affected areas after dark', 'Monitor local news for developing incidents'],
      regionalRisk:     {},
    };
  }

  return {
    id:                uuidv4(),
    date:              date.toISOString(),
    headline:          aiContent.headline,
    threatLevel,
    summary:           aiContent.summary,
    hotspots,
    keyDevelopments:   aiContent.keyDevelopments ?? [],
    notableIncidents:  aiContent.notableIncidents ?? [],
    advisories:        aiContent.advisories ?? [],
    regionalRisk:      aiContent.regionalRisk ?? {},
    incidentBreakdown: breakdown as DailyBrief['incidentBreakdown'],
    totalIncidents:    incidents.length,
    generatedAt:       new Date().toISOString(),
  };
}

function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf('{');
  const end   = text.lastIndexOf('}');
  if (start !== -1 && end !== -1) return text.slice(start, end + 1);
  return text;
}

function computeThreatLevel(
  incidents: RawIncidentRow[],
  criticalCount: number,
  fatalities: number
): ThreatLevel {
  const total = incidents.length;
  let score   = 0;

  if (criticalCount >= 5) score += 40;
  else if (criticalCount >= 2) score += 25;
  else if (criticalCount >= 1) score += 15;

  if (fatalities >= 20) score += 30;
  else if (fatalities >= 10) score += 20;
  else if (fatalities >= 5)  score += 10;
  else if (fatalities >= 1)  score += 5;

  if (total >= 50) score += 20;
  else if (total >= 20) score += 10;
  else if (total >= 10) score += 5;

  const level: ThreatLevel['level'] =
    score >= 70 ? 'extreme'  :
    score >= 50 ? 'high'     :
    score >= 30 ? 'elevated' :
    score >= 15 ? 'guarded'  : 'low';

  return { level, score, trend: 'stable' };
}

function buildEmptyBrief(
  date: Date,
  threatLevel: ThreatLevel,
  breakdown: Record<string, number>
): DailyBrief {
  return {
    id:                uuidv4(),
    date:              date.toISOString(),
    headline:          'No significant security incidents recorded in the last 48 hours.',
    threatLevel,
    summary:           'Nigeria security intelligence monitoring recorded no significant incidents for this period. Routine monitoring is ongoing across all 36 states and the FCT.',
    hotspots:          [],
    keyDevelopments:   ['No critical incidents logged', 'Monitoring active across all states', 'Normal security posture observed'],
    notableIncidents:  [],
    advisories:        ['Routine vigilance advised', 'Continue monitoring official channels'],
    regionalRisk:      {},
    incidentBreakdown: breakdown as DailyBrief['incidentBreakdown'],
    totalIncidents:    0,
    generatedAt:       new Date().toISOString(),
  };
}


