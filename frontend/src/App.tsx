import { useEffect, Component, ReactNode } from 'react';
import { useIncidentStore } from './store/incidentStore';
import { useAuthStore } from './store/authStore';
import { fetchIncidents, fetchDailyBrief } from './api/incidents';
import { useSocket } from './hooks/useSocket';
import { useKeyboardShortcuts, useAutoRefresh, useCriticalAlertSound } from './hooks/useEnhancements';

import LoginPage from './pages/LoginPage';
import Header              from './components/Layout/Header';
import TypeList            from './components/Layout/TypeList';
import IntelFeed           from './components/IntelFeed/IntelFeed';
import TacticalMap         from './components/Map/TacticalMap';
import IncidentDetailPanel from './components/Layout/IncidentDetailPanel';
import MapBriefPill        from './components/Map/MapBriefPill';
import MapTimelineScrubber from './components/Map/MapTimelineScrubber';
import ReportIncidentModal from './components/ReportIncident/ReportIncidentModal';
import AlertPanel          from './components/Alerts/AlertPanel';
import BottomTicker        from './components/Layout/BottomTicker';

// â”€â”€ Error Boundary â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(error: Error) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center h-screen bg-background">
          <div className="text-center p-8 max-w-md border border-border bg-panel">
            <div className="w-14 h-14 border border-sev-critical/30 bg-sev-critical/10 flex items-center justify-center mx-auto mb-4">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-sev-critical">
                <path d="M12 9v4M12 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="currentColor" strokeWidth="1.5"/>
              </svg>
            </div>
            <h2 className="text-heading text-lg font-semibold mono uppercase tracking-wider mb-2">System Error</h2>
            <p className="text-body text-sm mb-4">{(this.state.error as unknown as Error)?.message}</p>
            <button onClick={() => window.location.reload()} className="btn-primary px-6 py-2">
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// â”€â”€ Loading Screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function LoadingScreen() {
  return (
    <div className="flex items-center justify-center h-screen bg-background">
      <div className="text-center">
        <div className="w-12 h-12 border border-primary/40 bg-primary/5 flex items-center justify-center mx-auto mb-4">
          <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
        <p className="mono text-[11px] uppercase tracking-widest text-body">Loading intelligence dataâ€¦</p>
        <p className="mono text-[10px] text-muted-fg mt-1 uppercase tracking-wider">Connecting to The Watchman</p>
      </div>
    </div>
  );
}

// â”€â”€ Error Screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ErrorScreen({ message }: { message: string }) {
  const setError = useIncidentStore(s => s.setError);
  return (
    <div className="flex items-center justify-center h-screen bg-background">
      <div className="text-center p-8 max-w-md border border-border bg-panel">
        <div className="w-14 h-14 border border-sev-high/30 bg-sev-high/10 flex items-center justify-center mx-auto mb-4">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-sev-high">
            <path d="M12 9v4M12 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="currentColor" strokeWidth="1.5"/>
          </svg>
        </div>
        <h2 className="text-heading text-lg font-semibold mono uppercase tracking-wider mb-2">Connection Error</h2>
        <p className="text-body text-sm mb-4">{message}</p>
        <div className="flex gap-3 justify-center">
          <button onClick={() => window.location.reload()} className="btn-primary px-4 py-2">Retry</button>
          <button onClick={() => setError(null)} className="btn-ghost px-4 py-2">Dismiss</button>
        </div>
      </div>
    </div>
  );
}

// â”€â”€ Collapsed panel expand buttons â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CollapsedPanelButtons() {
  const sidebarOpen    = useIncidentStore(s => s.sidebarOpen);
  const intelFeedOpen  = useIncidentStore(s => s.intelFeedOpen);
  const toggleSidebar  = useIncidentStore(s => s.toggleSidebar);
  const toggleIntelFeed = useIncidentStore(s => s.toggleIntelFeed);

  return (
    <>
      {!sidebarOpen && (
        <button
          onClick={toggleSidebar}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-[1000] flex items-center gap-1 pl-1 pr-2 py-3 hide-mobile"
          style={{
            background: 'rgba(20,20,20,0.94)',
            border: '1px solid #2a2622',
            borderLeft: 'none',
            backdropFilter: 'blur(8px)',
            fontFamily: '"JetBrains Mono", monospace',
            writingMode: 'vertical-rl',
            textOrientation: 'mixed',
          }}
        >
          <svg width="9" height="9" viewBox="0 0 9 9" fill="none" style={{ color: '#6b6359', transform: 'rotate(-90deg)' }}>
            <path d="M2 1.5l3 3-3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span style={{ fontSize: '9px', color: '#b8b1a3', fontWeight: 700, letterSpacing: '0.08em' }}>CATEGORIES</span>
        </button>
      )}
      {!intelFeedOpen && (
        <button
          onClick={toggleIntelFeed}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-[1000] flex items-center gap-1 pr-1 pl-2 py-3 hide-mobile"
          style={{
            background: 'rgba(20,20,20,0.94)',
            border: '1px solid #2a2622',
            borderRight: 'none',
            backdropFilter: 'blur(8px)',
            fontFamily: '"JetBrains Mono", monospace',
            writingMode: 'vertical-rl',
            textOrientation: 'mixed',
          }}
        >
          <span style={{ fontSize: '9px', color: '#b8b1a3', fontWeight: 700, letterSpacing: '0.08em' }}>INTEL FEED</span>
          <svg width="9" height="9" viewBox="0 0 9 9" fill="none" style={{ color: '#6b6359', transform: 'rotate(90deg)' }}>
            <path d="M2 1.5l3 3-3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      )}
    </>
  );
}

// â”€â”€ Mobile FAB â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function MobileIntelToggle() {
  const intelFeedOpen   = useIncidentStore(s => s.intelFeedOpen);
  const selectedIncident = useIncidentStore(s => s.selectedIncident);
  const reportModalOpen = useIncidentStore(s => s.reportModalOpen);
  const toggleIntelFeed = useIncidentStore(s => s.toggleIntelFeed);
  const incidents       = useIncidentStore(s => s.incidents);
  if (intelFeedOpen || selectedIncident || reportModalOpen) return null;
  return (
    <button
      onClick={toggleIntelFeed}
      className="hide-desktop fixed bottom-[100px] right-5 z-[1100] flex items-center gap-2 px-4 py-3"
      style={{
        background: 'rgba(20,20,20,0.95)',
        border: '1px solid rgba(201,168,76,0.4)',
        backdropFilter: 'blur(12px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
      }}
    >
      <span className="w-2 h-2 rounded-full bg-sev-critical animate-pulse-dot" />
      <span className="mono text-[12px] font-semibold text-heading">{incidents.length} Events</span>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="text-primary">
        <path d="M2 8l4-4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </button>
  );
}

// â”€â”€ Main App â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function AppContent() {
  const {
    setIncidents, setDailyBrief,
    setLoading, setError,
    userLocation, loading, error,
  } = useIncidentStore();

  const { isAuthenticated, checkAuth } = useAuthStore();
  const { subscribeToLocation, requestNotificationPermission } = useSocket();

  useKeyboardShortcuts();
  useAutoRefresh();
  useCriticalAlertSound();

  // Check auth on mount (disabled - public access)
  // useEffect(() => {
  //   checkAuth();
  // }, []);

  useEffect(() => {
    // if (!isAuthenticated) return; // Disabled - public access

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const page = await fetchIncidents({ pageSize: 2000 });
        setIncidents(page.items);
        useIncidentStore.getState().setTotalInDb(page.total);
        fetchDailyBrief().then(brief => { if (brief) setDailyBrief(brief); }).catch(() => {});
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to connect to server');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []); // Removed isAuthenticated dependency

  useEffect(() => {
    if (!userLocation) return;
    subscribeToLocation(userLocation.lat, userLocation.lng, 100);
    requestNotificationPermission();
  }, [userLocation?.lat, userLocation?.lng]);

  // Show login page if not authenticated (disabled - public access)
  // if (!isAuthenticated) {
  //   return <LoginPage />;
  // }

  if (error && !loading && useIncidentStore.getState().incidents.length === 0) {
    return <ErrorScreen message={error} />;
  }
  if (loading && useIncidentStore.getState().incidents.length === 0) {
    return <LoadingScreen />;
  }

  return (
    <div className="flex flex-col overflow-hidden h-[100dvh] bg-background">
      <Header />
      <BottomTicker />
      <div className="flex flex-1 overflow-hidden bg-background">
        <TypeList />
        <main className="flex-1 relative overflow-hidden bg-background">
          <TacticalMap />
          <MapBriefPill />
          <MapTimelineScrubber />
          <IncidentDetailPanel />
          <AlertPanel />
          <CollapsedPanelButtons />
          <MobileIntelToggle />
        </main>
        <IntelFeed />
      </div>
      <ReportIncidentModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
