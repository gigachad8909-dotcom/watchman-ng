import { useEffect, useRef } from 'react';
import { useIncidentStore } from '../store/incidentStore';
import { fetchIncidents } from '../api/incidents';

/**
 * Global keyboard shortcuts:
 *   Esc  — Close any open panel (detail, report modal, alert panel)
 *   /    — Focus search
 *   R    — Open report modal
 *   B    — Toggle daily brief
 *   C    — Toggle categories
 *   I    — Toggle intel feed
 */
export function useKeyboardShortcuts() {
  const selectIncident = useIncidentStore(s => s.selectIncident);
  const closeReportModal = useIncidentStore(s => s.closeReportModal);
  const openReportModal = useIncidentStore(s => s.openReportModal);
  const toggleSidebar = useIncidentStore(s => s.toggleSidebar);
  const toggleIntelFeed = useIncidentStore(s => s.toggleIntelFeed);
  const toggleAlertPanel = useIncidentStore(s => s.toggleAlertPanel);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      // Don't trigger if user is typing in an input
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      switch (e.key) {
        case 'Escape':
          selectIncident(null);
          closeReportModal();
          break;
        case '/':
          e.preventDefault();
          // Find and focus the search input
          const searchBtn = document.querySelector('[aria-label="Search"]') as HTMLButtonElement;
          searchBtn?.click();
          break;
        case 'r':
        case 'R':
          if (!e.ctrlKey && !e.metaKey) openReportModal();
          break;
        case 'c':
        case 'C':
          if (!e.ctrlKey && !e.metaKey) toggleSidebar();
          break;
        case 'i':
        case 'I':
          if (!e.ctrlKey && !e.metaKey) toggleIntelFeed();
          break;
      }
    }

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectIncident, closeReportModal, openReportModal, toggleSidebar, toggleIntelFeed, toggleAlertPanel]);
}

/**
 * Auto-refresh incidents every 30 seconds.
 * Only fetches if the tab is visible.
 * Always fetches ALL incidents — time window filtering is client-side only.
 */
export function useAutoRefresh() {
  const setIncidents = useIncidentStore(s => s.setIncidents);
  const lastRefresh = useRef(Date.now());

  // Initial fetch
  useEffect(() => {
    async function refetch() {
      try {
        const page = await fetchIncidents({ pageSize: 2000 });
        setIncidents(page.items);
        useIncidentStore.getState().setTotalInDb(page.total);
        lastRefresh.current = Date.now();
      } catch {}
    }
    refetch();
  }, [setIncidents]);

  // Periodic refresh every 30s — catches anything the socket missed
  useEffect(() => {
    const interval = setInterval(async () => {
      if (document.hidden) return;
      if (Date.now() - lastRefresh.current < 25_000) return;

      try {
        const page = await fetchIncidents({ pageSize: 2000 });
        setIncidents(page.items);
        useIncidentStore.getState().setTotalInDb(page.total);
        lastRefresh.current = Date.now();
      } catch {}
    }, 30_000);

    return () => clearInterval(interval);
  }, [setIncidents]);
}

/**
 * Play a sound + vibrate when a critical incident arrives via socket.
 */
export function useCriticalAlertSound() {
  const incidents = useIncidentStore(s => s.incidents);
  const prevCount = useRef(incidents.length);

  useEffect(() => {
    if (incidents.length <= prevCount.current) {
      prevCount.current = incidents.length;
      return;
    }

    // Check if the new incident(s) are critical
    const newOnes = incidents.slice(0, incidents.length - prevCount.current);
    const hasCritical = newOnes.some(i => i.severity === 'critical');

    if (hasCritical) {
      // Vibrate if supported
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);

      // Play alert tone
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 880;
        osc.type = 'sine';
        gain.gain.value = 0.3;
        osc.start();
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.stop(ctx.currentTime + 0.5);
      } catch {}
    }

    prevCount.current = incidents.length;
  }, [incidents]);
}
