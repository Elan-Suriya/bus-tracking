import { useCallback, useEffect, useState } from 'react';
import { calculateDistanceKm, estimateEtaMinutes } from '../utils/transitCalculations';

const FAV_STORAGE_KEY = 'smart_city_bus_favorites_v1';
const ALERTS_STORAGE_KEY = 'smart_city_bus_arrival_alerts_v1';

export function useFavoritesAndAlerts(enrichedBuses = [], stopsMap = {}) {
  const [favoriteRouteIds, setFavoriteRouteIds] = useState(() => {
    try {
      const saved = localStorage.getItem(FAV_STORAGE_KEY);
      return saved ? JSON.parse(saved) : ['route-101'];
    } catch {
      return ['route-101'];
    }
  });

  // Array of { id, busId, stopId, busNumber, stopName, triggered }
  const [arrivalAlerts, setArrivalAlerts] = useState(() => {
    try {
      const saved = localStorage.getItem(ALERTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favoriteRouteIds));
    } catch {
      // ignore
    }
  }, [favoriteRouteIds]);

  useEffect(() => {
    try {
      localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(arrivalAlerts));
    } catch {
      // ignore
    }
  }, [arrivalAlerts]);

  const pushNotification = useCallback((title, message, type = 'info') => {
    const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setNotifications((prev) => [{ id, title, message, type, timestamp: Date.now() }, ...prev].slice(0, 12));
  }, []);

  const dismissNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const toggleFavoriteRoute = useCallback((routeId) => {
    setFavoriteRouteIds((prev) =>
      prev.includes(routeId) ? prev.filter((id) => id !== routeId) : [...prev, routeId]
    );
  }, []);

  const toggleArrivalAlert = useCallback(
    (bus, stop) => {
      if (!bus || !stop) return;
      setArrivalAlerts((prev) => {
        const exists = prev.find((a) => a.busId === bus.busId && a.stopId === stop.stopId);
        if (exists) {
          pushNotification('Alert Removed', `Stopped arrival alerts for ${bus.busNumber} at ${stop.name}.`, 'info');
          return prev.filter((a) => !(a.busId === bus.busId && a.stopId === stop.stopId));
        }
        pushNotification(
          'Arrival Alert Active',
          `You will be notified when ${bus.busNumber} is within 3 mins of ${stop.name}.`,
          'success'
        );
        return [
          ...prev,
          {
            id: `${bus.busId}_${stop.stopId}`,
            busId: bus.busId,
            stopId: stop.stopId,
            busNumber: bus.busNumber,
            stopName: stop.name,
            triggered: false,
          },
        ];
      });
    },
    [pushNotification]
  );

  // Check arrival alerts whenever bus locations update
  useEffect(() => {
    if (!arrivalAlerts.length || !enrichedBuses.length) return;
    let updated = false;
    const nextAlerts = arrivalAlerts.map((alert) => {
      if (alert.triggered) return alert;
      const bus = enrichedBuses.find((b) => b.busId === alert.busId);
      const stop = stopsMap[alert.stopId];
      if (!bus?.location || !stop) return alert;

      const dist = calculateDistanceKm(
        bus.location.latitude,
        bus.location.longitude,
        stop.latitude,
        stop.longitude
      );
      const eta = estimateEtaMinutes(dist, bus.location.speedKmh);
      if (eta <= 3) {
        updated = true;
        pushNotification(
          `Bus ${bus.busNumber} Arriving Soon!`,
          `${bus.busNumber} is ${eta <= 0 ? 'arriving now' : `~${eta} min away`} at ${stop.name} (${bus.crowd.availableSeats} seats free).`,
          'arrival'
        );
        return { ...alert, triggered: true };
      }
      return alert;
    });

    if (updated) {
      setArrivalAlerts(nextAlerts);
    }
  }, [enrichedBuses, arrivalAlerts, stopsMap, pushNotification]);

  return {
    favoriteRouteIds,
    arrivalAlerts,
    notifications,
    toggleFavoriteRoute,
    toggleArrivalAlert,
    pushNotification,
    dismissNotification,
    clearAllNotifications: () => setNotifications([]),
  };
}
