// Watchman-NG Frontend - Security Dashboard Component
import { useState, useEffect } from 'react';
import api from '../../api/client';

interface SecurityDashboardProps {
  onClose: () => void;
}

export default function SecurityDashboard({ onClose }: SecurityDashboardProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const res = await api.get('/personnel/dashboard');
      setData(res.data.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="absolute top-16 right-3 z-[500] w-96 bg-panel border border-border shadow-2xl p-4">
        <div className="text-xs text-muted-fg text-center">Loading security dashboard...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="absolute top-16 right-3 z-[500] w-96 bg-panel border border-border shadow-2xl p-4">
        <div className="text-xs text-red-400">{error}</div>
      </div>
    );
  }

  if (!data) return null;

  const { overview, clusters, deployment, clusterThreats } = data;

  return (
    <div className="absolute top-16 right-3 z-[500] w-96 bg-panel border border-border shadow-2xl max-h-[calc(100vh-100px)] overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border sticky top-0 bg-panel">
        <span className="mono text-xs uppercase tracking-wider text-heading">Security Operations Dashboard</span>
        <button onClick={onClose} className="text-muted-fg hover:text-heading">✕</button>
      </div>

      <div className="p-3 space-y-3">
        {/* Overview Stats */}
        <div className="grid grid-cols-2 gap-2">
          <div className="px-3 py-2 bg-background border border-border">
            <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
              Personnel
            </div>
            <div className="text-2xl font-bold text-heading">{overview.totalPersonnel}</div>
          </div>
          <div className="px-3 py-2 bg-background border border-border">
            <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
              Households
            </div>
            <div className="text-2xl font-bold text-heading">{overview.totalHouseholds}</div>
          </div>
          <div className="px-3 py-2 bg-background border border-border">
            <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
              Clusters
            </div>
            <div className="text-2xl font-bold text-heading">{overview.totalClusters}</div>
          </div>
          <div
            className="px-3 py-2 border"
            style={{
              borderColor: getInterventionColor(overview.totalClusters),
              backgroundColor: `${getInterventionColor(overview.totalClusters)}20`
            }}
          >
            <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
              Alert Level
            </div>
            <div
              className="text-lg font-bold"
              style={{ color: getInterventionColor(overview.totalClusters) }}
            >
              {getAlertLevel(overview.totalClusters)}
            </div>
          </div>
        </div>

        {/* Deployment Recommendation */}
        <div
          className="px-3 py-3 border-l-4"
          style={{
            borderColor: getInterventionColor(overview.clusterCount),
            backgroundColor: `${getInterventionColor(overview.clusterCount)}15`
          }}
        >
          <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-2">
            🎯 Deployment Recommendation
          </div>
          <div className="text-sm font-medium text-heading mb-2">
            Level: {deployment.level.toUpperCase()}
          </div>
          <div className="space-y-1">
            {deployment.actions.map((action: string, i: number) => (
              <div key={i} className="text-xs text-body flex items-start gap-2">
                <span className="text-accent-gold">•</span>
                <span>{action}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Required Resources */}
        <div className="px-3 py-2 bg-background border border-border">
          <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-2">
            Required Resources
          </div>
          <div className="space-y-1">
            {deployment.resources && deployment.resources.map((resource: string, i: number) => (
              <div key={i} className="text-xs text-body flex items-start gap-2">
                <span className="text-accent-gold">•</span>
                <span>{resource}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Cluster Threats */}
        {clusterThreats && clusterThreats.length > 0 && (
          <div className="px-3 py-2 bg-background border border-border">
            <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-2">
              Cluster Threat Assessment
            </div>
            <div className="space-y-2">
              {clusterThreats.map((threat: any, i: number) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <span className="text-body">Cluster {i + 1}</span>
                  <span
                    className={`font-medium ${
                      threat.severity === 'high' ? 'text-red-400' :
                      threat.severity === 'medium' ? 'text-yellow-400' :
                      'text-green-400'
                    }`}
                  >
                    {threat.recentIncidents} incidents · {threat.severity.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Clusters List */}
        {clusters && clusters.length > 0 && (
          <div className="px-3 py-2 bg-background border border-border">
            <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-2">
              Active Clusters
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {clusters.map((cluster: any, i: number) => (
                <div
                  key={cluster.id}
                  className="px-2 py-2 border"
                  style={{ borderColor: cluster.color, backgroundColor: `${cluster.color}20` }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-heading">Cluster {i + 1}</span>
                    <span className="text-xs font-bold" style={{ color: cluster.color }}>
                      Score: {cluster.score}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted-fg space-y-0.5">
                    <div>{cluster.personnelCount} personnel · {cluster.householdCount} households</div>
                    <div>Radius: {(cluster.radius / 1000).toFixed(2)} km</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function getInterventionColor(clusterCount: number): string {
  if (clusterCount === 0) return '#6b6359';
  if (clusterCount === 1) return '#10b981';
  if (clusterCount >= 2 && clusterCount <= 4) return '#f59e0b';
  if (clusterCount >= 5 && clusterCount <= 10) return '#ef4444';
  return '#991b1b';
}

function getAlertLevel(clusterCount: number): string {
  if (clusterCount === 0) return 'NONE';
  if (clusterCount === 1) return 'LOW';
  if (clusterCount >= 2 && clusterCount <= 4) return 'MEDIUM';
  if (clusterCount >= 5 && clusterCount <= 10) return 'HIGH';
  return 'CRITICAL';
}
