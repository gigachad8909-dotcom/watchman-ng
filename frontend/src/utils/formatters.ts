import { formatDistanceToNow, format, parseISO } from 'date-fns';
import type { IncidentCategory, SeverityLevel, ThreatLevel } from '../types';

export function timeAgo(dateStr: string): string {
  try {
    return formatDistanceToNow(parseISO(dateStr), { addSuffix: true });
  } catch {
    return 'Unknown time';
  }
}

export function formatDate(dateStr: string, fmt = 'dd MMM yyyy, HH:mm'): string {
  try {
    return format(parseISO(dateStr), fmt);
  } catch {
    return dateStr;
  }
}

export function formatCategory(cat: IncidentCategory): string {
  const map: Record<IncidentCategory, string> = {
    kidnapping:    'Kidnapping',
    robbery:       'Robbery',
    terrorism:     'Terrorism',
    protest:       'Protest',
    scam:          'Scam / Fraud',
    shooting:      'Shooting',
    bombing:       'Bombing',
    accident:      'Accident',
    flood:         'Flood',
    fire:          'Fire',
    cult_violence: 'Cult Violence',
    other:         'Other',
  };
  return map[cat] ?? cat;
}

export function formatSeverity(s: SeverityLevel): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatThreatLevel(t: ThreatLevel['level']): string {
  const map: Record<ThreatLevel['level'], string> = {
    extreme:  'EXTREME',
    high:     'HIGH',
    elevated: 'ELEVATED',
    guarded:  'GUARDED',
    low:      'LOW',
  };
  return map[t] ?? t.toUpperCase();
}

export function threatLevelColor(t: ThreatLevel['level']): string {
  const map: Record<ThreatLevel['level'], string> = {
    extreme:  'text-red-500 bg-red-500/10 border-red-500/30',
    high:     'text-orange-500 bg-orange-500/10 border-orange-500/30',
    elevated: 'text-yellow-500 bg-yellow-500/10 border-yellow-500/30',
    guarded:  'text-blue-400 bg-blue-400/10 border-blue-400/30',
    low:      'text-green-500 bg-green-500/10 border-green-500/30',
  };
  return map[t] ?? 'text-gray-400 bg-gray-400/10 border-gray-400/30';
}

export function severityColor(s: SeverityLevel): string {
  const map: Record<SeverityLevel, string> = {
    critical: 'text-red-500',
    high:     'text-orange-500',
    medium:   'text-yellow-500',
    low:      'text-green-400',
  };
  return map[s] ?? 'text-gray-400';
}

export function severityBadgeClass(s: SeverityLevel): string {
  const map: Record<SeverityLevel, string> = {
    critical: 'bg-red-500/20 text-red-400 border border-red-500/30',
    high:     'bg-orange-500/20 text-orange-400 border border-orange-500/30',
    medium:   'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
    low:      'bg-green-500/20 text-green-400 border border-green-500/30',
  };
  return map[s] ?? 'bg-gray-500/20 text-gray-400';
}

export function categoryBadgeClass(cat: IncidentCategory): string {
  const map: Record<IncidentCategory, string> = {
    kidnapping:    'bg-red-500/15 text-red-400',
    robbery:       'bg-orange-500/15 text-orange-400',
    terrorism:     'bg-red-700/15 text-red-300',
    protest:       'bg-blue-500/15 text-blue-400',
    scam:          'bg-purple-500/15 text-purple-400',
    shooting:      'bg-red-500/15 text-red-400',
    bombing:       'bg-red-700/15 text-red-300',
    accident:      'bg-yellow-500/15 text-yellow-400',
    flood:         'bg-cyan-500/15 text-cyan-400',
    fire:          'bg-orange-600/15 text-orange-300',
    cult_violence: 'bg-pink-500/15 text-pink-400',
    other:         'bg-gray-500/15 text-gray-400',
  };
  return map[cat] ?? 'bg-gray-500/15 text-gray-400';
}

export function confidenceBar(score: number): string {
  if (score >= 0.8) return 'text-green-400';
  if (score >= 0.6) return 'text-yellow-400';
  return 'text-orange-400';
}
