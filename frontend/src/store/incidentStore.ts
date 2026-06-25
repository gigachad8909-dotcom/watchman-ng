import { create } from 'zustand';
import type {
  Incident, DailyBrief, Alert, IncidentFilters, MapViewport,
  IncidentCategory, SeverityLevel, IncidentSource, IncidentStatus,
} from '../types';
import { NIGERIA_CENTER } from '../utils/nigeriaGeo';

interface UserLocation {
  lat: number;
  lng: number;
  accuracy: number;
}

interface IncidentStore {
  // â”€â”€ Data â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  incidents:        Incident[];
  totalInDb:        number;
  selectedIncident: Incident | null;
  dailyBrief:       DailyBrief | null;
  alerts:           Alert[];
  unreadAlertCount: number;

  // â”€â”€ UI State â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  filters:            IncidentFilters;
  viewport:           MapViewport;
  userLocation:       UserLocation | null;
  sidebarOpen:        boolean;
  intelFeedOpen:      boolean;
  reportModalOpen:    boolean;
  alertPanelOpen:     boolean;
  loading:            boolean;
  error:              string | null;
  mapTimeWindowHours: number | null; // null = show all; N = last N hours
  feedTimeFilter:     string;        // '24h' | '48h' | '7d' | '14d' | '30d' | 'all'
  feedStatusFilter:   string;
  mapLayerMode:       'normal' | 'hotels' | 'personnel' | 'security';        // 'all' | IncidentStatus

  // â”€â”€ Computed â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  filteredIncidents: () => Incident[];

  // â”€â”€ Actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  setIncidents:      (incidents: Incident[]) => void;
  setTotalInDb:      (total: number) => void;
  addIncident:       (incident: Incident) => void;
  updateIncident:    (incident: Incident) => void;
  selectIncident:    (incident: Incident | null) => void;
  setDailyBrief:     (brief: DailyBrief) => void;
  addAlert:          (alert: Alert) => void;
  markAlertsRead:    () => void;
  setUserLocation:   (loc: UserLocation | null) => void;
  setFilters:           (filters: Partial<IncidentFilters>) => void;
  resetFilters:         () => void;
  setMapTimeWindow:     (hours: number | null) => void;
  setFeedTimeFilter:    (filter: string) => void;
  setFeedStatusFilter:  (filter: string) => void;
  setMapLayerMode:      (mode: 'normal' | 'hotels' | 'personnel' | 'security') => void;
  setViewport:       (viewport: MapViewport) => void;
  toggleSidebar:     () => void;
  toggleIntelFeed:   () => void;
  openReportModal:   () => void;
  closeReportModal:  () => void;
  toggleAlertPanel:  () => void;
  setLoading:        (loading: boolean) => void;
  setError:          (error: string | null) => void;
}

const defaultFilters: IncidentFilters = {
  categories:   [] as IncidentCategory[],
  severities:   [] as SeverityLevel[],
  states:       [],
  sourceTypes:  [] as IncidentSource[],
  verifiedOnly: false,
  searchQuery:  '',
  dateFrom:     undefined,
  dateTo:       undefined,
};

export const useIncidentStore = create<IncidentStore>((set, get) => ({
  // â”€â”€ Initial State â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  incidents:        [],
  totalInDb:        0,
  selectedIncident: null,
  dailyBrief:       null,
  alerts:           [],
  unreadAlertCount: 0,

  filters:             defaultFilters,
  viewport:            { center: NIGERIA_CENTER, zoom: 6 },
  userLocation:        null,
  sidebarOpen:         typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  intelFeedOpen:       typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  reportModalOpen:     false,
  alertPanelOpen:      false,
  loading:             false,
  error:               null,
  mapTimeWindowHours:  48,
  feedTimeFilter:      '48h',
  feedStatusFilter:    'all',
  mapLayerMode:        'normal',

  // â”€â”€ Computed â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  filteredIncidents: () => {
    const { incidents, filters, feedTimeFilter, feedStatusFilter } = get();

    // Time filter
    const TIME_MS: Record<string, number> = {
      '24h': 86_400_000, '48h': 172_800_000, '7d': 604_800_000,
      '14d': 1_209_600_000, '30d': 2_592_000_000, 'all': Infinity,
    };
    const now = Date.now();
    const timeMs = TIME_MS[feedTimeFilter] ?? Infinity;
    const timeCutoff = timeMs === Infinity ? 0 : now - timeMs;

    return incidents.filter(inc => {
      // Time filter
      if (timeCutoff > 0 && new Date(inc.occurredAt).getTime() < timeCutoff) return false;

      // Status/confidence filter
      const now = Date.now();
      if (feedStatusFilter === 'verified') {
        if (inc.confidenceScore < 0.85) return false;
      } else if (feedStatusFilter === 'likely') {
        if (inc.confidenceScore < 0.65 || inc.confidenceScore >= 0.85) return false;
      } else if (feedStatusFilter === 'possible') {
        if (inc.confidenceScore < 0.45 || inc.confidenceScore >= 0.65) return false;
      } else if (feedStatusFilter === 'unconfirmed') {
        if (inc.confidenceScore >= 0.45) return false;
      } else if (feedStatusFilter === 'breaking') {
        // Critical severity + reported within 1 hour
        if (!(inc.severity === 'critical' && (now - new Date(inc.reportedAt).getTime()) < 3_600_000)) return false;
      } else if (feedStatusFilter === 'developing') {
        // Not verified + not low severity
        if (inc.isVerified || inc.severity === 'low') return false;
      } else if (feedStatusFilter === 'confirmed') {
        if (!inc.isVerified) return false;
      } else if (feedStatusFilter === 'archived') {
        if (new Date(inc.occurredAt).getTime() >= now - 7 * 86_400_000) return false;
      }

      if (filters.categories.length && !filters.categories.includes(inc.category)) return false;
      if (filters.severities.length  && !filters.severities.includes(inc.severity))  return false;
      if (filters.states.length      && !filters.states.includes(inc.location.state)) return false;
      if (filters.sourceTypes.length && !filters.sourceTypes.includes(inc.source))    return false;
      if (filters.verifiedOnly       && !inc.isVerified)                               return false;

      if (filters.searchQuery) {
        const q = filters.searchQuery.toLowerCase();
        return (
          inc.title.toLowerCase().includes(q) ||
          inc.summary.toLowerCase().includes(q) ||
          inc.location.address.toLowerCase().includes(q) ||
          inc.location.state.toLowerCase().includes(q)
        );
      }
      return true;
    });
  },

  // â”€â”€ Actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  setIncidents:    (incidents) => set({ incidents }),
  setTotalInDb:    (total) => set({ totalInDb: total }),
  addIncident:     (incident) => set(s => ({ incidents: [incident, ...s.incidents] })),
  updateIncident:  (incident) => set(s => ({
    incidents: s.incidents.map(i => i.id === incident.id ? incident : i),
  })),
  selectIncident:  (incident) => set({ selectedIncident: incident }),

  setDailyBrief:   (brief) => set({ dailyBrief: brief }),

  addAlert: (alert) => set(s => ({
    alerts:           [alert, ...s.alerts],
    unreadAlertCount: s.unreadAlertCount + 1,
  })),
  markAlertsRead: () => set(s => ({
    alerts:           s.alerts.map(a => ({ ...a, read: true })),
    unreadAlertCount: 0,
  })),

  setUserLocation:  (loc) => set({ userLocation: loc }),

  setFilters: (partial) => set(s => ({
    filters: { ...s.filters, ...partial },
  })),
  resetFilters:     () => set({ filters: defaultFilters }),
  setMapTimeWindow: (hours) => set({ mapTimeWindowHours: hours }),
  setFeedTimeFilter: (filter) => set({ feedTimeFilter: filter }),
  setFeedStatusFilter: (filter) => set({ feedStatusFilter: filter }),
  setMapLayerMode: (mode) => set({ mapLayerMode: mode }),

  setViewport:      (viewport) => set({ viewport }),
  toggleSidebar:    () => set(s => ({ sidebarOpen: !s.sidebarOpen })),
  toggleIntelFeed:  () => set(s => ({ intelFeedOpen: !s.intelFeedOpen })),
  openReportModal:  () => set({ reportModalOpen: true }),
  closeReportModal: () => set({ reportModalOpen: false }),
  toggleAlertPanel: () => set(s => ({ alertPanelOpen: !s.alertPanelOpen })),
  setLoading:       (loading) => set({ loading }),
  setError:         (error) => set({ error }),
}));
