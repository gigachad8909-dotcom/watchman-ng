// ─── Incident Types ────────────────────────────────────────────────────────────

export type IncidentCategory =
  | 'kidnapping'
  | 'robbery'
  | 'terrorism'
  | 'protest'
  | 'scam'
  | 'shooting'
  | 'bombing'
  | 'accident'
  | 'flood'
  | 'fire'
  | 'cult_violence'
  | 'other';

export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low';

export type IncidentStatus = 'breaking' | 'developing' | 'confirmed' | 'resolved' | 'false_alarm';

export type IncidentSource = 'news' | 'user_report' | 'social_media' | 'official';

export interface Location {
  lat: number;
  lng: number;
  state: string;
  lga: string;            // Local Government Area
  address: string;
  geohash?: string;
  accuracy?: 'exact' | 'approximate' | 'city-level';
}

export interface Incident {
  id: string;
  title: string;
  summary: string;
  category: IncidentCategory;
  severity: SeverityLevel;
  location: Location;
  occurredAt: string;       // ISO date string
  reportedAt: string;
  source: IncidentSource;
  sourceUrl?: string;
  sourceName?: string;
  fatalities?: number;
  injuries?: number;
  confidenceScore: number;  // 0–1
  corroborationCount: number;
  isVerified: boolean;
  status?: IncidentStatus;
  tags: string[];
  mediaUrls?: string[];
}

// ─── User Reports ──────────────────────────────────────────────────────────────

export interface UserReport {
  id?: string;
  title: string;
  description: string;
  category: IncidentCategory;
  location: {
    lat: number;
    lng: number;
    address: string;
    state: string;
    lga: string;
  };
  occurredAt: string;
  reporterContact?: string;
  mediaUrls?: string[];
  status?: 'pending' | 'reviewing' | 'verified' | 'rejected';
  submittedAt?: string;
}

// ─── Daily Brief ───────────────────────────────────────────────────────────────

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
  detail:     string;
  fatalities: number;
  injuries:   number;
}

export interface DailyBrief {
  id: string;
  date: string;
  headline: string;
  threatLevel: ThreatLevel;
  summary: string;
  hotspots: string[];
  keyDevelopments: string[];
  notableIncidents: NotableIncident[];
  advisories: string[];
  regionalRisk: Record<string, string>;
  incidentBreakdown: Record<IncidentCategory, number>;
  totalIncidents: number;
  generatedAt: string;
}

// ─── Alerts ───────────────────────────────────────────────────────────────────

export interface Alert {
  id: string;
  incidentId: string;
  incident: Incident;
  triggeredAt: string;
  distanceKm?: number;       // Distance from user's location if available
  read: boolean;
}

// ─── Filters ──────────────────────────────────────────────────────────────────

export interface IncidentFilters {
  categories: IncidentCategory[];
  severities: SeverityLevel[];
  states: string[];
  status?: IncidentStatus;
  dateFrom?: string;
  dateTo?: string;
  sourceTypes: IncidentSource[];
  verifiedOnly: boolean;
  searchQuery: string;
}

export interface MapViewport {
  center: [number, number];
  zoom: number;
}

// ─── API Response Wrappers ────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ─── Socket Events ────────────────────────────────────────────────────────────

export interface SocketEvents {
  'incident:new':     (incident: Incident) => void;
  'incident:updated': (incident: Incident) => void;
  'alert:new':        (alert: Alert) => void;
  'brief:updated':    (brief: DailyBrief) => void;
}
