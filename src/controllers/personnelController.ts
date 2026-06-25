// Watchman-NG Backend - Personnel Controller
import { Request, Response } from 'express';
import { query, queryOne } from '../db/pool';
import { detectClusters, getIsolatedPersonnel, getDeploymentRecommendation } from '../utils/clustering';
import type { Personnel } from '../types/personnel';

// Get all personnel
export async function getAllPersonnel(req: Request, res: Response) {
  try {
    const personnel = await query<Personnel>(`
      SELECT * FROM personnel
      ORDER BY created_at DESC
    `);

    res.json({
      success: true,
      data: personnel
    });
  } catch (err: any) {
    console.error('Get personnel error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Add new personnel
export async function addPersonnel(req: Request, res: Response) {
  try {
    const { name, address, lat, lng, maritalStatus, familySize } = req.body;

    // Validation
    if (!name || !address || !lat || !lng) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    // Calculate household size (avg 4 per home)
    const householdSize = maritalStatus === 'single' ? familySize : Math.ceil(familySize * 1.2);

    const result = await query<Personnel>(`
      INSERT INTO personnel (name, address, lat, lng, marital_status, family_size, household_size)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [name, address, lat, lng, maritalStatus, familySize, householdSize]);

    res.status(201).json({
      success: true,
      data: result[0]
    });
  } catch (err: any) {
    console.error('Add personnel error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Update personnel
export async function updatePersonnel(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { name, address, lat, lng, maritalStatus, familySize } = req.body;

    const householdSize = maritalStatus === 'single' ? familySize : Math.ceil(familySize * 1.2);

    const result = await query<Personnel>(`
      UPDATE personnel
      SET name = $1, address = $2, lat = $3, lng = $4,
          marital_status = $5, family_size = $6, household_size = $7,
          updated_at = NOW()
      WHERE id = $8
      RETURNING *
    `, [name, address, lat, lng, maritalStatus, familySize, householdSize, id]);

    if (result.length === 0) {
      return res.status(404).json({ success: false, error: 'Personnel not found' });
    }

    res.json({
      success: true,
      data: result[0]
    });
  } catch (err: any) {
    console.error('Update personnel error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Delete personnel
export async function deletePersonnel(req: Request, res: Response) {
  try {
    const { id } = req.params;

    const result = await query(`
      DELETE FROM personnel WHERE id = $1 RETURNING id
    `, [id]);

    if (result.length === 0) {
      return res.status(404).json({ success: false, error: 'Personnel not found' });
    }

    res.json({ success: true });
  } catch (err: any) {
    console.error('Delete personnel error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Get cluster analysis
export async function getClusterAnalysis(req: Request, res: Response) {
  try {
    const personnel = await query<Personnel>('SELECT * FROM personnel');

    const clusters = detectClusters(personnel);
    const isolated = getIsolatedPersonnel(personnel, clusters);

    res.json({
      success: true,
      data: {
        totalPersonnel: personnel.length,
        clusters,
        isolated,
        clusterCount: clusters.length
      }
    });
  } catch (err: any) {
    console.error('Cluster analysis error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Get security dashboard data
export async function getSecurityDashboard(req: Request, res: Response) {
  try {
    const personnel = await query<Personnel>('SELECT * FROM personnel');
    const clusters = detectClusters(personnel);
    const isolated = getIsolatedPersonnel(personnel, clusters);
    const deployment = getDeploymentRecommendation(clusters.length);

    // Calculate stats
    const totalHouseholds = personnel.reduce((sum: number, p: Personnel) => sum + p.householdSize, 0);
    const avgClusterSize = clusters.length > 0
      ? clusters.reduce((sum: number, c) => sum + c.personnelCount, 0) / clusters.length
      : 0;

    // Get threat assessment for each cluster
    const clusterThreats = await Promise.all(
      clusters.map(async (cluster) => {
        const incidents = await query<any>(`
          SELECT COUNT(*) as count
          FROM incidents
          WHERE ST_DWithin(
            ST_MakePoint(lng, lat)::geography,
            ST_MakePoint($1, $2)::geography,
            5000
          )
          AND created_at > NOW() - INTERVAL '30 days'
        `, [cluster.centerLng, cluster.centerLat]);

        const incidentCount = parseInt(incidents[0]?.count || '0');
        return {
          clusterId: cluster.id,
          incidentCount,
          severity: incidentCount > 10 ? 'high' : incidentCount > 5 ? 'medium' : 'low'
        };
      })
    );

    res.json({
      success: true,
      data: {
        overview: {
          totalPersonnel: personnel.length,
          totalHouseholds,
          clusterCount: clusters.length,
          isolatedCount: isolated.length,
          avgClusterSize: Math.round(avgClusterSize * 10) / 10
        },
        deployment,
        clusters,
        isolated,
        clusterThreats
      }
    });
  } catch (err: any) {
    console.error('Security dashboard error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}
