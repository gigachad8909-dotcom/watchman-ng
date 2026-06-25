import api from './client';
import type {
  Incident, DailyBrief, UserReport,
  ApiResponse, PaginatedResponse, IncidentFilters, IncidentStatus,
} from '../types';

// ─── Incidents ─────────────────────────────────────────────────────────────────

export async function fetchIncidents(params?: {
  page?: number;
  pageSize?: number;
  filters?: Partial<IncidentFilters>;
}): Promise<PaginatedResponse<Incident>> {
  const query: Record<string, string | number | boolean> = {
    page:     params?.page     ?? 1,
    pageSize: params?.pageSize ?? 50,
  };
  if (params?.filters) {
    const f = params.filters;
    if (f.categories?.length)  query.categories  = f.categories.join(',');
    if (f.severities?.length)  query.severities  = f.severities.join(',');
    if (f.states?.length)      query.states       = f.states.join(',');
    if (f.verifiedOnly)        query.verifiedOnly = true;
    if (f.dateFrom)            query.dateFrom     = f.dateFrom;
    if (f.dateTo)              query.dateTo       = f.dateTo;
    if (f.searchQuery)         query.q            = f.searchQuery;
  }
  const res = await api.get<ApiResponse<PaginatedResponse<Incident>>>('/incidents', { params: query });
  return res.data.data;
}

export async function fetchIncidentById(id: string): Promise<Incident> {
  const res = await api.get<ApiResponse<Incident>>(`/incidents/${id}`);
  return res.data.data;
}

export async function fetchNearbyIncidents(
  lat: number, lng: number, radiusKm = 50
): Promise<Incident[]> {
  const res = await api.get<ApiResponse<Incident[]>>('/incidents/nearby', {
    params: { lat, lng, radiusKm },
  });
  return res.data.data;
}

export async function updateIncidentStatus(id: string, status: IncidentStatus): Promise<void> {
  await api.patch<ApiResponse<{ id: string; status: string }>>(`/incidents/${id}/status`, { status });
}

// ─── Daily Brief ───────────────────────────────────────────────────────────────

export async function fetchDailyBrief(period?: string): Promise<DailyBrief> {
  const params = period ? { period } : { period: 'today' };
  const res = await api.get<ApiResponse<DailyBrief>>('/brief', { params });
  return res.data.data;
}

// ─── User Reports ──────────────────────────────────────────────────────────────

export async function submitReport(report: UserReport): Promise<{ id: string }> {
  const res = await api.post<ApiResponse<{ id: string }>>('/reports', report);
  return res.data.data;
}

export async function uploadReportMedia(
  reportId: string, file: File
): Promise<{ url: string }> {
  const form = new FormData();
  form.append('file', file);
  const res = await api.post<ApiResponse<{ url: string }>>(
    `/reports/${reportId}/media`,
    form,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return res.data.data;
}

// ─── Geocoding ─────────────────────────────────────────────────────────────────

export async function geocodeAddress(
  address: string
): Promise<{ lat: number; lng: number; display: string; state: string; lga: string } | null> {
  try {
    const res = await api.get<ApiResponse<{ lat: number; lng: number; display: string; state: string; lga: string } | null>>(
      '/geocode',
      { params: { q: address } }
    );
    return res.data.data;
  } catch {
    return null;
  }
}

export async function reverseGeocode(
  lat: number, lng: number
): Promise<{ address: string; state: string; lga: string } | null> {
  try {
    const res = await api.get<ApiResponse<{ address: string; state: string; lga: string } | null>>(
      '/geocode/reverse',
      { params: { lat, lng } }
    );
    return res.data.data;
  } catch {
    return null;
  }
}
