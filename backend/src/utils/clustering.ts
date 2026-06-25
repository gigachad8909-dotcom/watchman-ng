// Watchman-NG Backend - Personnel Clustering Algorithm (DBSCAN)
import type { Personnel, PersonnelCluster, InterventionLevel } from '../types/personnel';

const MIN_CLUSTER_SIZE = 5;
const CLUSTER_RADIUS_KM = 2;

// Haversine distance formula (returns km)
function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// DBSCAN clustering algorithm
export function detectClusters(personnel: Personnel[]): PersonnelCluster[] {
  if (personnel.length < MIN_CLUSTER_SIZE) return [];

  const visited = new Set<string>();
  const clusters: PersonnelCluster[] = [];
  let clusterId = 0;

  for (const person of personnel) {
    if (visited.has(person.id)) continue;

    // Find neighbors within radius
    const neighbors = personnel.filter(p =>
      p.id !== person.id &&
      haversineDistance(person.lat, person.lng, p.lat, p.lng) <= CLUSTER_RADIUS_KM
    );

    if (neighbors.length + 1 < MIN_CLUSTER_SIZE) {
      visited.add(person.id);
      continue; // Not enough density
    }

    // Create cluster
    const clusterMembers = [person, ...neighbors];
    clusterMembers.forEach(m => visited.add(m.id));

    // Calculate cluster center (centroid)
    const centerLat = clusterMembers.reduce((sum: number, p: Personnel) => sum + p.lat, 0) / clusterMembers.length;
    const centerLng = clusterMembers.reduce((sum: number, p: Personnel) => sum + p.lng, 0) / clusterMembers.length;

    // Calculate cluster radius (max distance from center)
    const radiusKm = Math.max(
      ...clusterMembers.map(p => haversineDistance(centerLat, centerLng, p.lat, p.lng))
    );

    // Calculate total households
    const totalHouseholds = clusterMembers.reduce((sum: number, p: Personnel) => sum + p.householdSize, 0);

    // Calculate cluster score (density + population + compactness)
    const density = clusterMembers.length / (Math.PI * radiusKm * radiusKm);
    const populationFactor = totalHouseholds / 100;
    const compactnessFactor = 1 / (radiusKm + 0.1); // avoid division by zero
    const score = (density * 30) + (populationFactor * 40) + (compactnessFactor * 30);

    const clusterCount = clusters.length + 1;
    const interventionLevel = getInterventionLevel(clusterCount);

    clusters.push({
      id: `cluster-${++clusterId}`,
      personnelIds: clusterMembers.map(m => m.id),
      centerLat,
      centerLng,
      radius: radiusKm,
      personnelCount: clusterMembers.length,
      householdCount: totalHouseholds,
      score: Math.round(score * 10) / 10,
      interventionLevel,
      color: getClusterColor(clusterCount),
      createdAt: new Date().toISOString()
    });
  }

  return clusters.sort((a, b) => b.score - a.score);
}

// Get isolated personnel (not in any cluster)
export function getIsolatedPersonnel(personnel: Personnel[], clusters: PersonnelCluster[]): Personnel[] {
  if (clusters.length === 0) return personnel;

  return personnel.filter(person => {
    return !clusters.some(cluster =>
      haversineDistance(person.lat, person.lng, cluster.centerLat, cluster.centerLng) <= cluster.radius
    );
  });
}

// Get intervention level based on cluster count
function getInterventionLevel(clusterCount: number): InterventionLevel {
  if (clusterCount === 1) return 'dpo-liaison';
  if (clusterCount <= 4) return 'dpo-beatty-patrol';
  if (clusterCount <= 10) return 'dpo-beatty-commander-intel';
  return 'full-response';
}

// Get cluster color based on count
function getClusterColor(clusterCount: number): string {
  if (clusterCount === 1) return '#10b981'; // Green
  if (clusterCount <= 4) return '#f59e0b'; // Amber
  if (clusterCount <= 10) return '#ef4444'; // Red
  return '#991b1b'; // Dark red
}

// Get deployment recommendation based on cluster count
export function getDeploymentRecommendation(clusterCount: number): {
  level: InterventionLevel | 'none';
  actions: string[];
  resources: string[];
} {
  if (clusterCount === 0) {
    return {
      level: 'none',
      actions: ['No concentrated clusters detected', 'Maintain standard security posture'],
      resources: ['Standard patrol schedule']
    };
  }

  if (clusterCount === 1) {
    return {
      level: 'dpo-liaison',
      actions: [
        'Assign DPO for community liaison',
        'Conduct area familiarization',
        'Establish communication channels'
      ],
      resources: ['1 DPO', 'Community contact list']
    };
  }

  if (clusterCount <= 4) {
    return {
      level: 'dpo-beatty-patrol',
      actions: [
        'Deploy DPO for liaison',
        'Schedule regular Beatty/Police patrols',
        'Monitor cluster areas for incidents',
        'Conduct threat assessments'
      ],
      resources: ['1 DPO', '2-3 Patrol teams', 'Incident monitoring system']
    };
  }

  if (clusterCount <= 10) {
    return {
      level: 'dpo-beatty-commander-intel',
      actions: [
        'All Level 2 actions',
        'Assign Area Commander oversight',
        'Implement Intel sharing protocols',
        'Vehicle pin-down procedures in cluster zones',
        'Enhanced patrol frequency',
        'Emergency response drills'
      ],
      resources: [
        '1 Area Commander',
        '1-2 DPOs',
        '4-6 Patrol teams',
        'Intel coordination center',
        'Vehicle tracking system'
      ]
    };
  }

  // 11+ clusters
  return {
    level: 'full-response',
    actions: [
      'All Level 3 actions',
      'Activate Company Rapid Response Team',
      'Establish 24/7 monitoring of all cluster zones',
      'Implement threat-level escalation protocols',
      'Coordinate with local security agencies',
      'Conduct regular security briefings',
      'Emergency evacuation plans for each cluster'
    ],
    resources: [
      '1 Company Security Commander',
      '2-3 Area Commanders',
      '2-4 DPOs',
      '8-12 Patrol teams',
      '1 Rapid Response Team (6-8 personnel)',
      'Intel coordination center',
      'Vehicle tracking system',
      'Emergency communication network'
    ]
  };
}
