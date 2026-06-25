import { Router, Request, Response } from 'express';
import { query } from '../db/pool';

const router = Router();

// Haversine distance formula (returns km)
function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Cluster detection: identify groups of 5+ personnel within radius
function detectClusters(personnel: any[], radiusKm: number = 5): any[] {
  const clustered = personnel.map(p => ({ ...p, cluster_id: null, cluster_size: 0 }));
  let clusterIdCounter = 1;
  const processed = new Set<number>();

  for (let i = 0; i < clustered.length; i++) {
    if (processed.has(i)) continue;

    const nearby = [i];
    for (let j = 0; j < clustered.length; j++) {
      if (i === j || processed.has(j)) continue;
      const dist = haversineDistance(
        clustered[i].lat,
        clustered[i].lng,
        clustered[j].lat,
        clustered[j].lng
      );
      if (dist <= radiusKm) {
        nearby.push(j);
      }
    }

    // Only mark as cluster if 5+ personnel
    if (nearby.length >= 5) {
      nearby.forEach(idx => {
        clustered[idx].cluster_id = clusterIdCounter;
        clustered[idx].cluster_size = nearby.length;
        processed.add(idx);
      });
      clusterIdCounter++;
    }
  }

  return clustered;
}

// GET /api/personnel - fetch all personnel with cluster detection
router.get('/', async (req: Request, res: Response) => {
  try {
    const personnel = await query<any>(
      'SELECT id, name, address, lat, lng, marital_status, family_size, household_size, created_at FROM personnel ORDER BY created_at DESC'
    );
    const withClusters = detectClusters(personnel, 5); // 5km radius

    // Calculate cluster stats
    const clusters = withClusters
      .filter(p => p.cluster_id !== null)
      .reduce((acc: any[], p) => {
        const existing = acc.find(c => c.cluster_id === p.cluster_id);
        if (!existing) {
          acc.push({
            cluster_id: p.cluster_id,
            size: p.cluster_size,
            personnel_count: p.cluster_size,
            total_household: withClusters
              .filter(x => x.cluster_id === p.cluster_id)
              .reduce((sum, x) => sum + (x.household_size || 4), 0),
            center_lat: 0,
            center_lng: 0,
          });
        }
        return acc;
      }, []);

    // Calculate cluster centers
    clusters.forEach(cluster => {
      const members = withClusters.filter(p => p.cluster_id === cluster.cluster_id);
      cluster.center_lat = members.reduce((sum, p) => sum + p.lat, 0) / members.length;
      cluster.center_lng = members.reduce((sum, p) => sum + p.lng, 0) / members.length;
    });

    res.json({
      personnel: withClusters,
      clusters,
      total_personnel: personnel.length,
      clustered_personnel: withClusters.filter(p => p.cluster_id !== null).length,
      isolated_personnel: withClusters.filter(p => p.cluster_id === null).length,
    });
  } catch (error) {
    console.error('Error fetching personnel:', error);
    res.status(500).json({ error: 'Failed to fetch personnel' });
  }
});

// POST /api/personnel - add new personnel
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, address, lat, lng, marital_status, family_size } = req.body;

    if (!name || !address || lat === undefined || lng === undefined) {
      return res.status(400).json({ error: 'Missing required fields: name, address, lat, lng' });
    }

    const household_size = family_size || (marital_status === 'married' ? 4 : 1);

    const result = await query<any>(
      'INSERT INTO personnel (name, address, lat, lng, marital_status, family_size, household_size) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [name, address, lat, lng, marital_status || 'single', family_size || 1, household_size]
    );

    res.status(201).json(result[0]);
  } catch (error) {
    console.error('Error creating personnel:', error);
    res.status(500).json({ error: 'Failed to create personnel' });
  }
});

export default router;
