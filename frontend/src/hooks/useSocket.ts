import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useIncidentStore } from '../store/incidentStore';
import type { Incident, DailyBrief, Alert } from '../types';

let socketInstance: Socket | null = null;

export function useSocket() {
  const connected = useRef(false);
  const {
    addIncident, updateIncident, setDailyBrief, addAlert,
  } = useIncidentStore();

  useEffect(() => {
    if (connected.current) return;
    connected.current = true;

    socketInstance = io(window.location.origin, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketInstance.on('connect', () => {
      console.info('[Socket] Connected:', socketInstance?.id);
    });

    socketInstance.on('disconnect', (reason) => {
      console.warn('[Socket] Disconnected:', reason);
    });

    socketInstance.on('incident:new', (incident: Incident) => {
      addIncident(incident);
    });

    socketInstance.on('incident:updated', (incident: Incident) => {
      updateIncident(incident);
    });

    socketInstance.on('brief:updated', (brief: DailyBrief) => {
      setDailyBrief(brief);
    });

    socketInstance.on('alert:new', (alert: Alert) => {
      addAlert(alert);
      // Browser notification if permission granted
      if (Notification.permission === 'granted') {
        new Notification(`🚨 ${alert.incident.title}`, {
          body: `${alert.incident.location.address} • ${alert.incident.severity.toUpperCase()}`,
          icon: '/favicon.svg',
          tag:  alert.id,
        });
      }
    });

    return () => {
      socketInstance?.disconnect();
      socketInstance = null;
      connected.current = false;
    };
  }, [addIncident, updateIncident, setDailyBrief, addAlert]);

  /** Subscribe to alerts for a specific location */
  const subscribeToLocation = (lat: number, lng: number, radiusKm = 50) => {
    socketInstance?.emit('alerts:subscribe', { lat, lng, radiusKm });
  };

  const requestNotificationPermission = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  };

  return { subscribeToLocation, requestNotificationPermission };
}
