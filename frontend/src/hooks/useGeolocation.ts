import { useEffect, useRef, useCallback } from 'react';
import { useIncidentStore } from '../store/incidentStore';

interface GeolocationOptions {
  enableHighAccuracy?: boolean;
  timeout?: number;
  maximumAge?: number;
}

/**
 * Returns a `locate()` function that requests the user's position ON DEMAND.
 * Does NOT auto-request on mount — the browser prompt only fires when the
 * user explicitly triggers locate() (e.g. by clicking a "locate me" button).
 */
export function useGeolocation(options: GeolocationOptions = {}) {
  const setUserLocation = useIncidentStore(s => s.setUserLocation);
  const watchIdRef = useRef<number | null>(null);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return;

    // One-shot position request
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat:      pos.coords.latitude,
          lng:      pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        console.warn('Geolocation error:', err.message);
      },
      {
        enableHighAccuracy: options.enableHighAccuracy ?? true,
        timeout:            options.timeout            ?? 10000,
        maximumAge:         options.maximumAge         ?? 60000,
      }
    );

    // Start watching after user has explicitly consented
    stopWatching();
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLocation({
          lat:      pos.coords.latitude,
          lng:      pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => console.warn('Geolocation watch error:', err.message),
      { enableHighAccuracy: true, maximumAge: 30000 }
    );
  }, [setUserLocation, stopWatching, options.enableHighAccuracy, options.timeout, options.maximumAge]);

  // Clean up watcher on unmount
  useEffect(() => stopWatching, [stopWatching]);

  return { locate };
}
