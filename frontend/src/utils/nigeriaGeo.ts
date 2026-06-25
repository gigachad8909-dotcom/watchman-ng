// Nigeria geographic constants

export const NIGERIA_CENTER: [number, number] = [9.082, 8.6753];
export const NIGERIA_BOUNDS: [[number, number], [number, number]] = [
  [4.2, 2.7],
  [13.9, 15.0],
];

export const NIGERIA_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa',
  'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo',
  'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa',
  'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara',
  'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun',
  'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
] as const;

export type NigeriaState = typeof NIGERIA_STATES[number];

/** Approximate state centroids for clustering & fallback geocoding */
export const STATE_CENTROIDS: Record<string, [number, number]> = {
  'Abia':        [5.4527, 7.5248],
  'Adamawa':     [9.3265, 12.3984],
  'Akwa Ibom':   [5.0077, 7.8498],
  'Anambra':     [6.2107, 6.9658],
  'Bauchi':      [10.3158, 9.8442],
  'Bayelsa':     [4.7719, 6.0699],
  'Benue':       [7.3369, 8.7404],
  'Borno':       [11.8461, 13.1516],
  'Cross River': [5.8702, 8.5988],
  'Delta':       [5.8904, 5.6800],
  'Ebonyi':      [6.2649, 8.0137],
  'Edo':         [6.3350, 5.6037],
  'Ekiti':       [7.7190, 5.3110],
  'Enugu':       [6.4584, 7.5464],
  'FCT':         [8.8965, 7.1857],
  'Gombe':       [10.2791, 11.1671],
  'Imo':         [5.4921, 7.0267],
  'Jigawa':      [12.2280, 9.5616],
  'Kaduna':      [10.5222, 7.4383],
  'Kano':        [11.9964, 8.5167],
  'Katsina':     [12.9816, 7.6165],
  'Kebbi':       [11.4942, 4.2333],
  'Kogi':        [7.7337, 6.6906],
  'Kwara':       [8.9669, 4.3873],
  'Lagos':       [6.5244, 3.3792],
  'Nasarawa':    [8.4997, 8.1996],
  'Niger':       [10.0059, 5.5975],
  'Ogun':        [7.1608, 3.3494],
  'Ondo':        [7.2508, 5.1931],
  'Osun':        [7.5629, 4.5624],
  'Oyo':         [7.8500, 3.9300],
  'Plateau':     [9.2182, 9.5179],
  'Rivers':      [4.8396, 6.9114],
  'Sokoto':      [13.0059, 5.2476],
  'Taraba':      [7.9994, 10.7741],
  'Yobe':        [12.2939, 11.4390],
  'Zamfara':     [12.1702, 6.6673],
};

/**
 * Circle radius in metres so L.Circle visually covers each state
 * at national zoom (~6). Reflects real state area proportions.
 */
export const STATE_RADII: Record<string, number> = {
  'Lagos':       48000,
  'Anambra':     52000,
  'Imo':         54000,
  'Abia':        56000,
  'Ekiti':       58000,
  'Ebonyi':      58000,
  'Akwa Ibom':   66000,
  'Bayelsa':     64000,
  'Enugu':       66000,
  'FCT':         62000,
  'Rivers':      70000,
  'Delta':       76000,
  'Edo':         76000,
  'Cross River': 90000,
  'Ondo':        82000,
  'Ogun':        82000,
  'Osun':        72000,
  'Oyo':         96000,
  'Kogi':        92000,
  'Kwara':       98000,
  'Benue':      102000,
  'Nasarawa':    82000,
  'Plateau':     92000,
  'Gombe':       82000,
  'Adamawa':    112000,
  'Taraba':     125000,
  'Borno':      155000,
  'Yobe':       112000,
  'Bauchi':      98000,
  'Jigawa':      98000,
  'Kano':        92000,
  'Katsina':    104000,
  'Kaduna':     112000,
  'Zamfara':    112000,
  'Kebbi':      108000,
  'Sokoto':     104000,
  'Niger':      145000,
};

export function getStateRadius(state: string): number {
  return STATE_RADII[state] ?? 80000;
}

export const CATEGORY_COLORS: Record<string, string> = {
  kidnapping:    '#EF4444',
  robbery:       '#F97316',
  terrorism:     '#DC2626',
  protest:       '#4F89F5',
  scam:          '#9B6EF5',
  shooting:      '#EF4444',
  bombing:       '#DC2626',
  accident:      '#F0A030',
  flood:         '#22D4EE',
  fire:          '#FF6324',
  cult_violence: '#F472B6',
  other:         '#6B7280',
};

export const SEVERITY_COLORS: Record<string, string> = {
  critical: '#EF2B3E',
  high:     '#F97316',
  medium:   '#F0A030',
  low:      '#12B381',
};

export const SEVERITY_ORDER: Record<string, number> = {
  critical: 4,
  high:     3,
  medium:   2,
  low:      1,
};

/** Return the worst severity string from a list */
export function maxSeverity(severities: string[]): string {
  return severities.reduce((best, s) =>
    (SEVERITY_ORDER[s] ?? 0) > (SEVERITY_ORDER[best] ?? 0) ? s : best,
    'low'
  );
}
