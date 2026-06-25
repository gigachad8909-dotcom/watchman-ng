export interface ThreatLevel {
  level: 'extreme' | 'high' | 'elevated' | 'guarded' | 'low';
  score: number;
  trend: 'rising' | 'stable' | 'falling';
}

export interface NotableIncident {
  title:      string;
  state:      string;
  category:   string;
  severity:   string;
  detail:     string;   // 1–2 sentence human-readable detail
  fatalities: number;
  injuries:   number;
}

export interface DailyBrief {
  id:                string;
  date:              string;
  headline:          string;
  threatLevel:       ThreatLevel;
  summary:           string;
  hotspots:          string[];
  keyDevelopments:   string[];
  notableIncidents:  NotableIncident[];
  advisories:        string[];
  regionalRisk:      Record<string, string>;
  incidentBreakdown: Record<string, number>;
  totalIncidents:    number;
  generatedAt:       string;
}
