/**
 * Risk Scoring Algorithm for TheWatchman
 *
 * Calculates 0-100 risk scores based on:
 * - Incident severity (critical > high > medium > low)
 * - Recency (exponential decay over 7 days)
 * - Proximity (inverse square law)
 * - Incident frequency
 */

interface Incident {
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: string;
  occurredAt: string;
  distance?: number; // km
  fatalities?: number;
  injuries?: number;
}

// Severity weights (0-100 scale)
const SEVERITY_WEIGHTS = {
  critical: 100,
  high: 60,
  medium: 30,
  low: 10,
} as const;

// Category multipliers (some incident types are inherently riskier)
const CATEGORY_MULTIPLIERS = {
  terrorism: 1.5,
  bombing: 1.5,
  kidnapping: 1.3,
  assassination: 1.2,
  armed_robbery: 1.1,
  shooting: 1.0,
  communal_violence: 0.9,
  cult_violence: 0.8,
  cattle_rustling: 0.7,
  gbv: 0.6,
  piracy: 0.9,
  missing_person: 0.5,
  protest: 0.4,
  scam: 0.2,
  other: 0.5,
} as const;

/**
 * Calculate recency decay factor (1.0 = today, 0.0 = 7+ days ago)
 * Uses exponential decay: factor = e^(-days / 2.5)
 */
function getRecencyDecay(occurredAt: string): number {
  const now = Date.now();
  const occurred = new Date(occurredAt).getTime();
  const ageMs = now - occurred;
  const ageDays = ageMs / (1000 * 60 * 60 * 24);

  // Exponential decay with half-life of ~2.5 days
  return Math.exp(-ageDays / 2.5);
}

/**
 * Calculate distance decay factor (1.0 = at location, 0.0 = far away)
 * Uses inverse square law with smooth cutoff
 */
function getDistanceDecay(distanceKm: number): number {
  if (distanceKm <= 1) return 1.0;
  if (distanceKm >= 100) return 0.01;

  // Inverse square with smooth falloff
  return Math.max(0.01, 1 / (1 + Math.pow(distanceKm / 10, 2)));
}

/**
 * Calculate single incident risk contribution
 */
export function calculateIncidentRisk(incident: Incident): number {
  const baseScore = SEVERITY_WEIGHTS[incident.severity] || 10;
  const categoryMult = CATEGORY_MULTIPLIERS[incident.category as keyof typeof CATEGORY_MULTIPLIERS] || 0.5;
  const recencyDecay = getRecencyDecay(incident.occurredAt);
  const distanceDecay = incident.distance !== undefined ? getDistanceDecay(incident.distance) : 1.0;

  // Casualty bonus (adds urgency for high-casualty incidents)
  const casualties = (incident.fatalities || 0) + (incident.injuries || 0) * 0.5;
  const casualtyBonus = Math.min(20, casualties * 2);

  const score = (baseScore + casualtyBonus) * categoryMult * recencyDecay * distanceDecay;
  return Math.max(0, Math.min(100, score));
}

/**
 * Calculate aggregate risk score for multiple incidents
 * Uses logarithmic aggregation to prevent runaway scores
 */
export function calculateAreaRiskScore(incidents: Incident[]): number {
  if (incidents.length === 0) return 0;

  // Calculate individual contributions
  const contributions = incidents.map(calculateIncidentRisk);

  // Aggregate using logarithmic sum to prevent score explosion
  // Formula: total = 100 * (1 - e^(-sum/50))
  const sum = contributions.reduce((acc, val) => acc + val, 0);
  const aggregated = 100 * (1 - Math.exp(-sum / 50));

  return Math.round(Math.max(0, Math.min(100, aggregated)));
}

/**
 * Get risk level label from score
 */
export function getRiskLevel(score: number): 'low' | 'medium' | 'high' | 'critical' {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

/**
 * Get risk color code
 */
export function getRiskColor(score: number): string {
  if (score >= 75) return '#dc2626'; // red
  if (score >= 50) return '#ea580c'; // orange
  if (score >= 25) return '#ca8a04'; // yellow
  return '#16a34a'; // green
}

/**
 * Calculate threat vectors breakdown
 */
export function calculateThreatVectors(incidents: Incident[]): Record<string, number> {
  const vectors: Record<string, number> = {
    terrorism: 0,
    banditry: 0,
    kidnapping: 0,
    armed_robbery: 0,
    communal_violence: 0,
    insurgency: 0,
    cult_violence: 0,
    cybercrime: 0,
  };

  for (const incident of incidents) {
    // Map categories to threat vectors
    if (incident.category === 'terrorism' || incident.category === 'bombing') {
      vectors.terrorism++;
    } else if (incident.category === 'kidnapping') {
      vectors.kidnapping++;
      vectors.banditry++; // Kidnapping often linked to banditry
    } else if (incident.category === 'armed_robbery' || incident.category === 'robbery') {
      vectors.armed_robbery++;
    } else if (incident.category === 'communal_violence') {
      vectors.communal_violence++;
    } else if (incident.category === 'cult_violence') {
      vectors.cult_violence++;
    } else if (incident.category === 'scam') {
      vectors.cybercrime++;
    }
  }

  return vectors;
}

/**
 * Calculate safe travel windows based on incident time patterns
 */
export function calculateSafeTravelWindows(incidents: Incident[]): {
  safestHours: number[];
  riskiestHours: number[];
  recommendation: string;
} {
  // Count incidents by hour
  const hourCounts = new Array(24).fill(0);

  for (const incident of incidents) {
    const hour = new Date(incident.occurredAt).getHours();
    const weight = calculateIncidentRisk(incident);
    hourCounts[hour] += weight;
  }

  // Find safest and riskiest periods
  const hoursWithScores = hourCounts.map((count, hour) => ({ hour, score: count }));
  hoursWithScores.sort((a, b) => a.score - b.score);

  const safestHours = hoursWithScores.slice(0, 6).map(h => h.hour).sort((a, b) => a - b);
  const riskiestHours = hoursWithScores.slice(-6).map(h => h.hour).sort((a, b) => a - b);

  // Generate recommendation
  let recommendation = '🌙 Travel 7AM-7PM; avoid beginning journeys after dark';

  if (riskiestHours.every(h => h >= 20 || h <= 5)) {
    recommendation = '🌙 Night travel is highly inadvisable; travel between 8AM-6PM';
  } else if (riskiestHours.some(h => h >= 7 && h <= 19)) {
    recommendation = '💡 Exercise caution during peak hours; early morning (6-8AM) safest';
  }

  return {
    safestHours,
    riskiestHours,
    recommendation,
  };
}
