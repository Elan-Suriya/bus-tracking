import { useEffect, useMemo, useState } from 'react';
import { transitService } from '../services/transitService';
import {
  getBusStopProgress,
  getCrowdStatus,
} from '../utils/transitCalculations';

export function useTransitData() {
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    try {
      const unsubscribe = transitService.subscribe((nextState) => {
        setSnapshot(nextState);
        setLoading(false);
      });
      return unsubscribe;
    } catch (err) {
      setError(err?.message || 'Failed to connect to transit feed.');
      setLoading(false);
      return undefined;
    }
  }, []);

  const derived = useMemo(() => {
    if (!snapshot) {
      return {
        buses: [],
        enrichedBuses: [],
        routes: [],
        stops: [],
        stopsMap: {},
        routesMap: {},
        busLocations: {},
        trips: [],
        passengerUpdates: [],
        simulationEnabled: true,
        mode: 'demo',
      };
    }

    const stopsMap = Object.fromEntries(snapshot.stops.map((s) => [s.stopId, s]));
    const routesMap = Object.fromEntries(snapshot.routes.map((r) => [r.routeId, r]));

    const enrichedBuses = snapshot.buses.map((bus) => {
      const route = routesMap[bus.routeId] || null;
      const location = snapshot.busLocations[bus.busId] || null;
      const crowd = getCrowdStatus(bus.currentPassengers, bus.capacity);
      const progress = getBusStopProgress(location, route, stopsMap);
      const isLiveGps = location?.source === 'DRIVER_GPS' && !location?.isSimulated;

      return {
        ...bus,
        route,
        location,
        crowd,
        progress,
        isLiveGps,
      };
    });

    return {
      ...snapshot,
      stopsMap,
      routesMap,
      enrichedBuses,
    };
  }, [snapshot]);

  return {
    ...derived,
    loading,
    error,
    setSimulationEnabled: (val) => transitService.setSimulationEnabled(val),
    resetDemoData: () => transitService.resetDemoData(),
    updatePassengerCount: (args) => transitService.updatePassengerCount(args),
    pushBusLocation: (args) => transitService.pushBusLocation(args),
    advanceBusStop: (busId) => transitService.advanceBusStop(busId),
    startBusTrip: (args) => transitService.startBusTrip(args),
    endBusTrip: (args) => transitService.endBusTrip(args),
    saveBus: (payload) => transitService.saveBus(payload),
    deleteBus: (busId) => transitService.deleteBus(busId),
    saveRoute: (payload) => transitService.saveRoute(payload),
    deleteRoute: (routeId) => transitService.deleteRoute(routeId),
    saveStop: (payload) => transitService.saveStop(payload),
    deleteStop: (stopId) => transitService.deleteStop(stopId),
    seedFirebaseSampleData: () => transitService.seedFirebaseSampleData(),
  };
}
