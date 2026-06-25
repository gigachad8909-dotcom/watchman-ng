import { useIncidentStore } from '../../store/incidentStore';
import { timeAgo } from '../../utils/formatters';

export default function AlertPanel() {
  const alertPanelOpen  = useIncidentStore(s => s.alertPanelOpen);
  const toggleAlertPanel = useIncidentStore(s => s.toggleAlertPanel);
  const alerts          = useIncidentStore(s => s.alerts);
  const markAlertsRead  = useIncidentStore(s => s.markAlertsRead);

  if (!alertPanelOpen) return null;

  const unread = alerts.filter(a => !a.read);

  return (
    <>
      <div
        className="fixed inset-0 z-[850] bg-background/40 backdrop-blur-sm animate-fade-in"
        onClick={toggleAlertPanel}
      />
      <aside className="fixed top-0 right-0 bottom-0 z-[860] w-full sm:w-[380px] bg-panel border-l border-border flex flex-col animate-slide-in-r shadow-panel">
        <header className="h-12 px-4 flex items-center justify-between border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-primary">
              <path d="M7 2a4.5 4.5 0 0 1 4.5 4.5v2.5l.75 1.25H1.75L2.5 9V6.5A4.5 4.5 0 0 1 7 2z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
              <path d="M5.5 10.5a1.5 1.5 0 0 0 3 0" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
            </svg>
            <span className="mono text-[10px] tracking-[0.2em] uppercase text-heading">Proximity Alerts</span>
          </div>
          <div className="flex items-center gap-3">
            {unread.length > 0 && (
              <button onClick={markAlertsRead} className="mono text-[9px] tracking-widest uppercase text-muted-fg hover:text-heading transition-colors">
                Mark all read
              </button>
            )}
            <button onClick={toggleAlertPanel} className="text-muted-fg hover:text-heading transition-colors">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto scroll-thin p-2 space-y-1.5">
          {alerts.length === 0 ? (
            <div className="text-center py-16 px-6">
              <div className="w-12 h-12 mx-auto border border-border flex items-center justify-center mb-3">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-muted-fg">
                  <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" stroke="currentColor" strokeWidth="1.5"/>
                  <path d="M7 7l6 6M13 7l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </div>
              <h3 className="text-heading text-sm font-medium">No active alerts</h3>
              <p className="text-body text-xs mt-1">Enable location to receive proximity warnings for incidents near you.</p>
              <button className="mt-4 mono text-[10px] tracking-widest uppercase bg-primary/10 border border-primary/40 text-primary px-3 py-1.5">
                Enable location
              </button>
            </div>
          ) : (
            alerts.map(a => (
              <div
                key={a.id}
                className={`bg-surface border p-2.5 flex gap-2.5 transition-opacity ${a.read ? 'border-border opacity-60' : 'border-sev-critical/40'}`}
              >
                <span className="w-1 self-stretch bg-sev-critical shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-heading">{a.incident.title}</div>
                  <div className="mono text-[9px] tracking-wider text-muted-fg mt-1 flex items-center gap-2">
                    {a.distanceKm && <span className="text-sev-high">{a.distanceKm.toFixed(1)} KM</span>}
                    <span>·</span>
                    <span>{timeAgo(a.triggeredAt)}</span>
                    <span>·</span>
                    <span className="uppercase">{a.incident.severity}</span>
                  </div>
                </div>
                {!a.read && (
                  <button
                    onClick={() => {
                      const store = useIncidentStore.getState();
                      store.markAlertsRead();
                    }}
                    className="text-muted-fg hover:text-heading self-start transition-colors"
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
