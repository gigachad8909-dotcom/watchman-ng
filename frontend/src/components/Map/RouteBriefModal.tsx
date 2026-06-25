interface RouteBriefModalProps {
  routeData: any;
  onClose: () => void;
}

export default function RouteBriefModal({ routeData, onClose }: RouteBriefModalProps) {
  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-panel border border-border shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between px-4 py-3 border-b border-border bg-panel">
          <div>
            <h2 className="mono text-sm uppercase tracking-wider text-heading">
              Route Intelligence Brief
            </h2>
            <div className="text-xs text-muted-fg mt-1">
              {routeData.origin} → {routeData.destination}
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-fg hover:text-heading text-xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Route Summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="px-3 py-2 bg-background border border-border">
              <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                Distance
              </div>
              <div className="text-xl font-bold text-heading">
                {routeData.route.distanceKm} km
              </div>
            </div>
            <div className="px-3 py-2 bg-background border border-border">
              <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                Est. Time
              </div>
              <div className="text-xl font-bold text-heading">
                {routeData.travelTime.hours}h {routeData.travelTime.minutes}m
              </div>
            </div>
            <div
              className="px-3 py-2 border"
              style={{
                borderColor: routeData.risk.color,
                backgroundColor: `${routeData.risk.color}20`
              }}
            >
              <div className="mono text-[10px] uppercase tracking-widest text-muted-fg mb-1">
                Risk Score
              </div>
              <div className="text-xl font-bold" style={{ color: routeData.risk.color }}>
                {routeData.risk.score}/100
              </div>
            </div>
          </div>

          {/* Risk Summary */}
          <div
            className="px-4 py-3 border-l-4"
            style={{
              borderColor: routeData.risk.color,
              backgroundColor: `${routeData.risk.color}15`
            }}
          >
            <div className="text-sm font-medium text-heading">
              {routeData.risk.summary}
            </div>
            <div className="text-xs text-muted-fg mt-1">
              {routeData.analytics.totalIncidents} incidents detected along route (last 7 days)
            </div>
          </div>

          {/* AI Brief */}
          {routeData.aiBrief && (
            <div className="px-4 py-3 bg-background border border-accent-gold">
              <div className="mono text-[11px] uppercase tracking-widest text-accent-gold mb-3">
                🤖 AI Intelligence Analysis
              </div>
              <div className="text-sm text-body leading-relaxed whitespace-pre-line">
                {routeData.aiBrief}
              </div>
            </div>
          )}

          {/* Threat Vectors */}
          {routeData.analytics.threatVectors && Object.values(routeData.analytics.threatVectors).some((v: any) => v > 0) && (
            <div className="px-4 py-3 bg-background border border-border">
              <div className="mono text-[11px] uppercase tracking-widest text-muted-fg mb-3">
                Threat Breakdown
              </div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(routeData.analytics.threatVectors)
                  .filter(([_, count]) => (count as number) > 0)
                  .map(([type, count]) => (
                    <div key={type} className="flex items-center justify-between px-3 py-2 bg-panel border border-border">
                      <span className="text-xs text-body capitalize">
                        {type.replace('_', ' ')}
                      </span>
                      <span className="text-sm font-bold text-heading">{count as number}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Travel Advisory */}
          {routeData.analytics.travelWindows && (
            <div className="px-4 py-3 bg-background border border-border">
              <div className="mono text-[11px] uppercase tracking-widest text-muted-fg mb-2">
                Travel Advisory
              </div>
              <div className="text-sm text-body">
                {routeData.analytics.travelWindows.recommendation}
              </div>
            </div>
          )}

          {/* Close Button */}
          <button
            onClick={onClose}
            className="w-full px-4 py-2 text-sm mono uppercase tracking-wider bg-accent-gold text-background hover:bg-accent-gold/90"
          >
            Close Brief
          </button>
        </div>
      </div>
    </div>
  );
}
